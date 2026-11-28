import { corsOriginMatcher, corsOriginOption } from "./cors-origin";

describe("corsOriginMatcher", () => {
  const match = corsOriginMatcher([
    "https://english360-api.onrender.com",
    "https://app.example.com/",
    "http://localhost:*",
    "http://127.0.0.1:*",
  ]);

  it.each([
    "https://english360-api.onrender.com",
    "https://app.example.com",
    "http://localhost:5173",
    "http://localhost:54321",
    "http://localhost",
    "http://127.0.0.1:8080",
  ])("allows %s", (origin) => {
    expect(match(origin)).toBe(true);
  });

  it.each([
    "https://evil.com",
    "http://localhost.evil.com",
    "http://localhost:5173.evil.com",
    "https://localhost:5173",
    "http://127.0.0.2:8080",
    "https://english360-api.onrender.com.evil.com",
  ])("rejects %s", (origin) => {
    expect(match(origin)).toBe(false);
  });

  it('a standalone "*" entry allows every origin (dev/test machines)', () => {
    const all = corsOriginMatcher(["https://english360-api.onrender.com", "*"]);
    expect(all("http://localhost:5050")).toBe(true);
    expect(all("https://anything.example")).toBe(true);
  });

  it("ignores wildcard hosts (only the port may be *)", () => {
    expect(corsOriginMatcher(["https://*.example.com"])("https://a.example.com")).toBe(false);
  });
});

describe("corsOriginOption", () => {
  it("lets requests without an Origin through (mobile app, curl)", () => {
    const cb = jest.fn();
    corsOriginOption([])(undefined, cb);
    expect(cb).toHaveBeenCalledWith(null, true);
  });

  it("answers false for an unknown origin instead of erroring", () => {
    const cb = jest.fn();
    corsOriginOption(["http://localhost:*"])("https://evil.com", cb);
    expect(cb).toHaveBeenCalledWith(null, false);
  });
});
