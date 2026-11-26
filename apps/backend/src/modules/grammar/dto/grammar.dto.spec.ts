import { plainToInstance } from "class-transformer";
import { validateSync } from "class-validator";
import { GrammarQueryDto } from "./grammar.dto";

const errorsOf = (raw: object) =>
  validateSync(plainToInstance(GrammarQueryDto, raw)).map((e) => e.property);

describe("GrammarQueryDto", () => {
  it("không truyền gì là hợp lệ", () => {
    expect(errorsOf({})).toEqual([]);
  });

  it("q tối đa 100 ký tự", () => {
    expect(errorsOf({ q: "a".repeat(100) })).toEqual([]);
    expect(errorsOf({ q: "a".repeat(101) })).toEqual(["q"]);
  });

  it("group tối đa 50 ký tự", () => {
    expect(errorsOf({ group: "a".repeat(51) })).toEqual(["group"]);
  });
});
