import { describe, it, expect } from "vitest";
import { sniffSheetFormat, svgIsSafe, normaliseVideoUrl, validOrder, slugify, lines } from "@/lib/uploads";
import { csvEscape, toCsv } from "@/lib/reports";
import { newToken, hashToken } from "@/lib/tokens";

describe("sheet music sniffing", () => {
  it("detects formats from content, not the file name", () => {
    expect(sniffSheetFormat(Buffer.from("%PDF-1.7\n..."))).toBe("PDF");
    expect(sniffSheetFormat(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]))).toBe("PNG");
    expect(sniffSheetFormat(Buffer.from('<?xml version="1.0"?>\n<score-partwise version="4.0"><part-list/></score-partwise>'))).toBe("MUSICXML");
    expect(sniffSheetFormat(Buffer.from('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBe("SVG");
  });
  it("rejects anything else", () => {
    expect(sniffSheetFormat(Buffer.from("<html><body>hi</body></html>"))).toBeNull();
    expect(sniffSheetFormat(Buffer.from("PK\x03\x04compressed-mxl"))).toBeNull();
    expect(sniffSheetFormat(Buffer.from("short"))).toBeNull();
  });
});

describe("svgIsSafe", () => {
  it("accepts plain drawings", () => expect(svgIsSafe('<svg><rect width="1" height="1"/></svg>')).toBe(true));
  it.each([
    "<svg><script>alert(1)</script></svg>",
    '<svg onload="x()"></svg>',
    '<svg><a href="javascript:x()"/></svg>',
    "<svg><foreignObject/></svg>",
    '<svg><image xlink:href="https://evil.test/x.png"/></svg>',
  ])("rejects %s", (s) => expect(svgIsSafe(s)).toBe(false));
});

describe("normaliseVideoUrl", () => {
  it("turns YouTube and Vimeo links into privacy-friendly embeds", () => {
    expect(normaliseVideoUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(normaliseVideoUrl("https://youtu.be/dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(normaliseVideoUrl("https://vimeo.com/123456")).toBe("https://player.vimeo.com/video/123456");
    expect(normaliseVideoUrl("https://player.vimeo.com/video/42")).toBe("https://player.vimeo.com/video/42");
  });
  it("rejects other hosts, http and odd ids", () => {
    expect(normaliseVideoUrl("http://youtube.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(normaliseVideoUrl("https://evil.test/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(normaliseVideoUrl("https://youtu.be/abc\"><script>")).toBeNull();
    expect(normaliseVideoUrl("javascript:alert(1)")).toBeNull();
  });
});

describe("helpers", () => {
  it("validOrder requires an exact permutation", () => {
    expect(validOrder(["a", "b", "c"], ["c", "a", "b"])).toBe(true);
    expect(validOrder(["a", "b", "c"], ["a", "a", "b"])).toBe(false);
    expect(validOrder(["a", "b"], ["a", "b", "x"])).toBe(false);
    expect(validOrder(["a", "b"], ["a", "x"])).toBe(false);
  });
  it("slugify", () => {
    expect(slugify("Bell Piano: Discovery!")).toBe("bell-piano-discovery");
    expect(slugify("Écossaise in C")).toBe("ecossaise-in-c");
    expect(slugify("???")).toBe("item");
  });
  it("lines trims and drops blanks", () => expect(lines(" a \r\n\n b ")).toEqual(["a", "b"]));
});

describe("CSV export", () => {
  it("quotes and neutralises formulas", () => {
    expect(csvEscape('say "hi", ok')).toBe('"say ""hi"", ok"');
    expect(csvEscape("=HYPERLINK(\"x\")")).toBe("\"'=HYPERLINK(\"\"x\"\")\"");
    expect(csvEscape("+1")).toBe("'+1");
    expect(csvEscape(null)).toBe("");
    expect(toCsv([["a", 1], ["b", 2]])).toBe("a,1\r\nb,2\r\n");
  });
});

describe("invitation tokens", () => {
  it("are random and only the hash is stored", () => {
    const a = newToken(), b = newToken();
    expect(a.token).not.toBe(b.token);
    expect(a.token.length).toBeGreaterThanOrEqual(40);
    expect(a.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(a.hash).toBe(hashToken(a.token));
    expect(a.hash).not.toBe(a.token);
  });
});
