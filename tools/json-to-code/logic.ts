import { generateJava } from "../json-to-java/logic";

export type CodeResult = { ok: true; output: string } | { ok: false; error: string };
type Lang = "typescript" | "python" | "java";

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function cap(value: string) {
  const name = value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[^A-Za-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
  return name || "Value";
}

function uniqueName(base: string, used: Set<string>) {
  let name = base;
  let suffix = 2;
  while (used.has(name)) {
    name = base + suffix;
    suffix += 1;
  }
  used.add(name);
  return name;
}

const pythonKeywords = new Set([
  "False", "None", "True", "and", "as", "assert", "async", "await", "break",
  "class", "continue", "def", "del", "elif", "else", "except", "finally",
  "for", "from", "global", "if", "import", "in", "is", "lambda", "nonlocal",
  "not", "or", "pass", "raise", "return", "try", "while", "with", "yield",
  "match", "case",
]);

const pythonBuiltins = new Set([
  "Any", "Dict", "List", "Optional", "Value", "json", "dataclass",
]);

function pythonFieldName(raw: string) {
  let name = raw.replace(/[^A-Za-z0-9_]/g, "_");
  if (!name) name = "value";
  if (/^\d/.test(name)) name = "_" + name;
  if (pythonKeywords.has(name) || ["self", "cls", "from_dict"].includes(name)) {
    name += "_";
  }
  return name;
}

function pythonClassName(raw: string, used: Set<string>) {
  let name = cap(raw);
  if (/^\d/.test(name)) name = "Model" + name;
  if (pythonKeywords.has(name) || pythonBuiltins.has(name)) name += "Model";
  return uniqueName(name, used);
}

type PythonType = {
  type: string;
  deserialize: string;
  model?: boolean;
};

type PythonState = {
  classes: string[];
  classNames: Set<string>;
};

function pythonType(value: unknown, hint: string, state: PythonState): PythonType {
  if (value === null) {
    return { type: "Optional[Any]", deserialize: "data.get(KEY)" };
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return { type: "List[Any]", deserialize: "data.get(KEY, [])" };
    }

    const item = pythonType(value[0], hint + "Item", state);
    const deserialize = item.model
      ? "[" + item.type + ".from_dict(item) if item is not None else None for item in data.get(KEY, [])]"
      : "data.get(KEY, [])";

    return { type: "List[" + item.type + "]", deserialize };
  }

  if (typeof value === "string") {
    return { type: "str", deserialize: "str(data.get(KEY))" };
  }
  if (typeof value === "boolean") {
    return { type: "bool", deserialize: "bool(data.get(KEY))" };
  }
  if (typeof value === "number") {
    const type = Number.isInteger(value) ? "int" : "float";
    return { type, deserialize: type + "(data.get(KEY))" };
  }

  const className = pythonClassName(hint, state.classNames);
  const usedFields = new Set<string>();
  const fields = Object.entries(value as Record<string, unknown>).map(([jsonKey, item]) => {
    const field = pythonType(item, cap(jsonKey), state);
    return {
      name: uniqueName(pythonFieldName(jsonKey), usedFields),
      type: field.type,
      deserialize: field.deserialize.replaceAll("KEY", JSON.stringify(jsonKey)),
    };
  });

  const body = fields.map((field) => "    " + field.name + ": " + field.type).join("\n") || "    pass";
  const assignments = fields
    .map((field) => "            " + field.name + "=" + field.deserialize + ",")
    .join("\n");

  state.classes.push(
    "@dataclass\nclass " + className + ":\n" + body +
    "\n\n    @classmethod\n    def from_dict(cls, data: Dict[str, Any]) -> \"" + className + "\":\n" +
    "        return cls(\n" + assignments + "\n        )",
  );

  return {
    type: className,
    deserialize: className + ".from_dict(data.get(KEY)) if data.get(KEY) is not None else None",
    model: true,
  };
}

function generatePython(value: unknown): CodeResult {
  const arrayRoot = Array.isArray(value);
  const root = arrayRoot ? value[0] : value;
  if (!isRecord(root)) {
    return { ok: false, error: "Use a JSON object or a non-empty array of objects to generate Python." };
  }

  const state: PythonState = {
    classes: [],
    classNames: new Set(pythonBuiltins),
  };
  pythonType(root, "Root", state);

  // JSON.stringify creates a valid Python double-quoted string literal here:
  // embedded quotes, backslashes and newlines are escaped before code output.
  const jsonLiteral = JSON.stringify(JSON.stringify(value));
  const usage = arrayRoot
    ? "models = [Root.from_dict(item) for item in data]"
    : "model = Root.from_dict(data)";

  return {
    ok: true,
    output:
      "from __future__ import annotations\n\n" +
      "import json\n" +
      "from dataclasses import dataclass\n" +
      "from typing import Any, Dict, List, Optional\n\n\n" +
      state.classes.reverse().join("\n\n") +
      "\n\n\n# Example usage\n" +
      "json_string = " + jsonLiteral + "\n" +
      "data = json.loads(json_string)\n" +
      usage + "\n",
  };
}

const typeScriptReserved = new Set([
  "any", "boolean", "break", "case", "catch", "class", "const", "continue",
  "debugger", "default", "delete", "do", "else", "enum", "export", "extends",
  "false", "finally", "for", "function", "if", "import", "in", "instanceof",
  "new", "null", "number", "private", "protected", "public", "return", "static",
  "super", "switch", "this", "throw", "true", "try", "typeof", "var", "void",
  "while", "with", "yield", "string", "symbol", "unknown", "object",
  "String", "Number", "Boolean", "Object", "Array", "Date", "Promise",
]);

function typeScriptClassName(raw: string, usedNames: Set<string>) {
  let name = cap(raw);
  if (/^\d/.test(name)) name = "Model" + name;
  if (typeScriptReserved.has(name) || typeScriptReserved.has(name.toLowerCase())) name += "Model";
  return uniqueName(name, usedNames);
}

const typeScriptReserved = new Set([
  "any", "boolean", "break", "case", "catch", "class", "const", "continue",
  "debugger", "default", "delete", "do", "else", "enum", "export", "extends",
  "false", "finally", "for", "function", "if", "import", "in", "instanceof",
  "new", "null", "number", "private", "protected", "public", "return", "static",
  "super", "switch", "this", "throw", "true", "try", "typeof", "var", "void",
  "while", "with", "yield", "string", "symbol", "unknown", "object",
  "String", "Number", "Boolean", "Object", "Array", "Date", "Promise",
]);

function typeScriptClassName(raw: string, usedNames: Set<string>) {
  let name = cap(raw);
  if (/^\d/.test(name)) name = "Model" + name;
  if (typeScriptReserved.has(name.toLowerCase())) name += "Model";
  return uniqueName(name, usedNames);
}

function typeScriptType(
  value: unknown,
  hint: string,
  definitions: string[],
  usedNames: Set<string>,
  isRoot = false,
): string {
  if (value === null) return "unknown";

  if (Array.isArray(value)) {
    const itemType = value.length
      ? typeScriptType(value[0], hint + "Item", definitions, usedNames)
      : "unknown";
    return itemType + "[]";
  }

  if (typeof value === "string") return "string";
  if (typeof value === "number") return "number";
  if (typeof value === "boolean") return "boolean";

  if (isRoot) usedNames.add("Root");
  const name = isRoot ? "Root" : typeScriptClassName(hint, usedNames);
  const fields = Object.entries(value as Record<string, unknown>).map(([key, item]) => {
    const itemType = typeScriptType(item, cap(key), definitions, usedNames);
    const safeKey = /^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key);
    return "  " + safeKey + ": " + itemType + ";";
  });

  definitions.push(
    "export interface " + name + " {\n" + fields.join("\n") + "\n}",
  );
  return name;
}

export function jsonToCode(input: string, lang: Lang): CodeResult {
  if (lang === "java") return generateJava(input);
  if (!input.trim()) return { ok: false, error: "Paste JSON to generate code." };

  try {
    const parsed: unknown = JSON.parse(input);
    const isObjectArray =
      Array.isArray(parsed) && parsed.length > 0 && parsed.every(isRecord);

    if (!isRecord(parsed) && !isObjectArray) {
      return {
        ok: false,
        error: "Use a JSON object or a non-empty array of objects to generate code.",
      };
    }

    if (lang === "python") return generatePython(parsed);

    const root = Array.isArray(parsed) ? parsed[0] : parsed;
    const definitions: string[] = [];
    const usedNames = new Set<string>();
    typeScriptType(root, "Root", definitions, usedNames, true);

    return { ok: true, output: definitions.reverse().join("\n\n") };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Invalid JSON.",
    };
  }
}
