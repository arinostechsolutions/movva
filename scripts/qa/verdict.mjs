export function verdict({ stdout, status, error }) {
  const count = (key) => {
    const matches = [
      ...(stdout ?? "").matchAll(
        new RegExp("^# " + key + " ([0-9]+)\\r?$", "gm"),
      ),
    ];
    return matches.length === 1 ? Number(matches[0][1]) : null;
  };
  const tests = count("tests"),
    passed = count("pass");
  const complete =
    tests > 0 &&
    tests === passed &&
    ["fail", "skipped", "todo", "cancelled"].every((key) => count(key) === 0);
  return {
    tests,
    passed,
    status:
      error || status !== 0 || count("fail") > 0
        ? "failed"
        : complete
          ? "passed"
          : "incomplete",
  };
}
