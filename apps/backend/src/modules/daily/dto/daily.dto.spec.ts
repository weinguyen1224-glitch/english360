import "reflect-metadata"; // implicit conversion đọc kiểu field qua metadata; app thật được Nest nạp sẵn
import { plainToInstance } from "class-transformer";
import { validateSync } from "class-validator";
import { DailyQueryDto } from "./daily.dto";

// Query string luôn là chuỗi; enableImplicitConversion của ValidationPipe đổi sang số.
const errorsOf = (raw: object) =>
  validateSync(
    plainToInstance(DailyQueryDto, raw, { enableImplicitConversion: true }),
  ).map((e) => e.property);

describe("DailyQueryDto", () => {
  it("không truyền gì là hợp lệ", () => {
    expect(errorsOf({})).toEqual([]);
  });

  it("words và questions là số nguyên 1..20", () => {
    expect(errorsOf({ words: "1", questions: "20" })).toEqual([]);
    expect(errorsOf({ words: "0" })).toEqual(["words"]);
    expect(errorsOf({ questions: "21" })).toEqual(["questions"]);
    expect(errorsOf({ words: "2.5" })).toEqual(["words"]);
    expect(errorsOf({ words: "abc" })).toEqual(["words"]);
  });
});
