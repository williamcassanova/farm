import { z } from "zod";
import { modules, relations, type Module } from "./modules";
const uuid = z.string().uuid();
export const mutation = z.object({
  table: z
    .string()
    .refine((x) => Object.hasOwn(modules, x) || x === "schedule_occurrences"),
  expectedUser: uuid.optional(),
  data: z.record(z.string(), z.unknown()),
  id: uuid.optional(),
  farm: uuid.optional(),
  version: z.string().optional(),
  archive: z.boolean().optional(),
  count: z.number().int().min(1).max(1000).optional(),
});
export function validateFields(table: Module, data: Record<string, unknown>) {
  const schema: Record<string, z.ZodType> = {};
  for (const field of modules[table].fields) {
    let value: z.ZodType = z
      .string()
      .trim()
      .min(1)
      .max(field.type === "textarea" ? 8000 : 300);
    if (field.options)
      value = z.string().refine((x) => field.options!.includes(x));
    if (field.type === "integer")
      value = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
    if (field.type === "number")
      value = z
        .number()
        .min(field.key === "temperature" ? -100 : 0)
        .max(field.key === "humidity" ? 100 : 1e12);
    if (field.type === "date") value = z.iso.date();
    if (field.type === "datetime-local")
      value = z.iso.datetime({ offset: true });
    if (field.type && relations[field.type]) value = uuid;
    schema[field.key] = field.optional ? value.nullish() : value;
  }
  if (table === "agricultural_units") {
    schema.x = z.number().min(0).max(100000).optional();
    schema.y = schema.x;
    schema.rotation = z.number().min(0).lt(360).optional();
    schema.map_width = z.number().min(24).max(1200).optional();
    schema.map_height = schema.map_width;
  }
  if (table === "nursery_trays")
    schema.cells = z
      .record(
        z.string().regex(/^\d{1,5}$/),
        z.enum([
          "Kosong",
          "Sudah disemai",
          "Berkecambah",
          "Bibit sehat",
          "Bibit gagal",
          "Dipindah tanam",
        ]),
      )
      .optional();
  return z.object(schema).parse(data);
}
