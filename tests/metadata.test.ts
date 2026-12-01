import { describe, expect, it } from "vitest";
import { parseTopics, validateTopics } from "../src/metadata";

describe("parseTopics", () => {
  it("splits comma- and newline-separated values and removes duplicates", () => {
    expect(parseTopics("typescript, browser-extension\ntypescript")).toEqual([
      "typescript",
      "browser-extension"
    ]);
  });

  it("ignores empty values", () => {
    expect(parseTopics(" , \n ")).toEqual([]);
  });
});

describe("validateTopics", () => {
  it("rejects more than 20 topics", () => {
    expect(validateTopics(Array.from({ length: 21 }, (_, index) => `topic-${index}`))).toContain(
      "up to 20"
    );
  });

  it("rejects uppercase and invalid characters", () => {
    expect(validateTopics(["GitHub"])).toContain("not a valid topic");
  });

  it("accepts valid lowercase topic names", () => {
    expect(validateTopics(["web-extension", "v3"])).toBeNull();
  });
});
