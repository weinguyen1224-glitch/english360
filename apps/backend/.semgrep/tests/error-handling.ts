function a() {
  // ruleid: no-throw-generic-error
  throw new Error("x");
}
function b() {
  // ok: no-throw-generic-error
  throw new BadRequestException("x");
}
function c() {
  // ruleid: no-error-swallowing
  try {
    run();
  } catch (e) {}
}
function d() {
  // ok: no-error-swallowing
  try {
    run();
  } catch (e) {
    logger.error(e);
  }
}
