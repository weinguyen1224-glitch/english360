function a() {
  // ruleid: no-hardcoded-exception-message
  throw new BadRequestException("Unsafe SQL");
}
function b() {
  // ruleid: no-hardcoded-exception-message
  throw new NotFoundException(`Missing ${id}`);
}
function c() {
  // ok: no-hardcoded-exception-message
  throw new BadRequestException(t("errors.ai.unsafeSql"));
}
