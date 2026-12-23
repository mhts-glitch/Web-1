import type { PGlite } from "@electric-sql/pglite";

/**
 * The part of the Supabase query builder the payment code uses, run against a
 * real Postgres (PGlite), so tests cover the actual tables and constraints.
 */
export function pgliteSupabase(db: PGlite) {
  return { from: (table: string) => new Query(db, table) };
}

type Result = { data: unknown; error: { message: string } | null; count?: number | null };
type Row = Record<string, unknown>;

class Query implements PromiseLike<Result> {
  private kind: "select" | "insert" | "update" | "upsert" = "select";
  private columns = "*";
  private rows: Row[] = [];
  private filters: string[] = [];
  private values: unknown[] = [];
  private tail = "";
  private one: "maybe" | "must" | null = null;
  private counting = false;
  private returning = false;
  private conflict: { on?: string; ignore: boolean } = { ignore: false };

  constructor(private db: PGlite, private table: string) {}

  select(columns = "*", options?: { count?: string; head?: boolean }) {
    this.columns = columns;
    this.counting = Boolean(options?.head);
    this.returning = true;
    return this;
  }
  insert(rows: Row | Row[]) {
    return this.write("insert", rows);
  }
  update(row: Row) {
    return this.write("update", row);
  }
  upsert(rows: Row | Row[], options?: { onConflict?: string; ignoreDuplicates?: boolean }) {
    this.conflict = { on: options?.onConflict, ignore: Boolean(options?.ignoreDuplicates) };
    return this.write("upsert", rows);
  }
  private write(kind: "insert" | "update" | "upsert", rows: Row | Row[]) {
    this.kind = kind;
    this.rows = Array.isArray(rows) ? rows : [rows];
    return this;
  }
  private param(value: unknown) {
    this.values.push(value);
    return `$${this.values.length}`;
  }
  private where(column: string, operator: string, value: unknown) {
    this.filters.push(`${column} ${operator} ${this.param(value)}`);
    return this;
  }
  eq(column: string, value: unknown) {
    return this.where(column, "=", value);
  }
  neq(column: string, value: unknown) {
    return this.where(column, "<>", value);
  }
  gte(column: string, value: unknown) {
    return this.where(column, ">=", value);
  }
  in(column: string, values: unknown[]) {
    this.filters.push(values.length ? `${column} in (${values.map((value) => this.param(value)).join(", ")})` : "false");
    return this;
  }
  not(column: string, _operator: "in", list: string) {
    const values = list.slice(1, -1).split(",");
    this.filters.push(`${column} not in (${values.map((value) => this.param(value)).join(", ")})`);
    return this;
  }
  or(expression: string) {
    const parts = expression.split(",").map((part) => {
      const [column, ...rest] = part.split(".");
      if (rest.join(".") !== "not.is.null") throw new Error(`Unsupported or(): ${part}`);
      return `${column} is not null`;
    });
    this.filters.push(`(${parts.join(" or ")})`);
    return this;
  }
  order(column: string, options?: { ascending?: boolean }) {
    this.tail += `${this.tail.includes("order by") ? "," : " order by"} ${column} ${options?.ascending === false ? "desc" : "asc"}`;
    return this;
  }
  limit(count: number) {
    this.tail += ` limit ${count}`;
    return this;
  }
  range(from: number, to: number) {
    this.tail += ` offset ${from} limit ${to - from + 1}`;
    return this;
  }
  maybeSingle() {
    this.one = "maybe";
    return this;
  }
  single() {
    this.one = "must";
    return this;
  }

  private sql() {
    const where = () => (this.filters.length ? ` where ${this.filters.join(" and ")}` : "");
    const returning = this.returning ? ` returning ${this.columns}` : "";
    if (this.kind === "select") return `select ${this.counting ? "count(*)::int as count" : this.columns} from ${this.table}${where()}${this.tail}`;
    if (this.kind === "update") {
      const set = Object.entries(this.rows[0]!).map(([column, value]) => `${column} = ${this.param(value)}`);
      return `update ${this.table} set ${set.join(", ")}${where()}${returning}`;
    }
    const columns = Object.keys(this.rows[0]!);
    const tuples = this.rows.map((row) => `(${columns.map((column) => this.param(row[column])).join(", ")})`);
    const conflict =
      this.kind === "insert"
        ? ""
        : ` on conflict (${this.conflict.on ?? KEYS[this.table]}) do ${this.conflict.ignore ? "nothing" : `update set ${columns.map((column) => `${column} = excluded.${column}`).join(", ")}`}`;
    return `insert into ${this.table} (${columns.join(", ")}) values ${tuples.join(", ")}${conflict}${returning}`;
  }

  private async run(): Promise<Result> {
    try {
      const { rows } = await this.db.query<Row>(this.sql(), this.values);
      if (this.counting) return { data: null, count: rows[0]!.count as number, error: null };
      const data = JSON.parse(JSON.stringify(rows)) as Row[];
      if (this.one) {
        if (data.length > 1 || (this.one === "must" && data.length === 0)) return { data: null, error: { message: `${data.length} rows` } };
        return { data: data[0] ?? null, error: null };
      }
      return { data: this.returning ? data : null, error: null };
    } catch (error) {
      return { data: null, error: { message: (error as Error).message } };
    }
  }
  then<A = Result, B = never>(done?: ((value: Result) => A | PromiseLike<A>) | null, failed?: ((reason: unknown) => B | PromiseLike<B>) | null) {
    return this.run().then(done, failed);
  }
}

const KEYS: Record<string, string> = { stripe_catalog: "variant_id, test", stripe_webhooks: "test", store_settings: "key" };
