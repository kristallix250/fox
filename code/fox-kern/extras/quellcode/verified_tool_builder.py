# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (c) 2026 SÆPHRiX
import ast
import os
import subprocess
import sys
import tempfile
from google import genai
from google.genai import types
from pydantic import BaseModel, Field

MODEL = "gemini-2.5-flash"


class ToolSpec(BaseModel):
    tool_name: str = Field(description="Kurzer Name ohne Leerzeichen, z. B. port_scanner")
    description: str = Field(description="Was das Tool exakt erledigt")
    python_code: str = Field(description="Vollstaendiger, lauffaehiger Python-Code ohne Markdown")
    unit_test_code: str = Field(description="Assert-Tests, die das Tool gegen Randfaelle pruefen")


def validate_python_syntax(code: str) -> tuple[bool, str]:
    try:
        ast.parse(code)
        return True, "Syntax OK"
    except SyntaxError as exc:
        return False, f"SyntaxError: {exc}"


def run_in_sandbox(tool_code: str, test_code: str) -> tuple[bool, str]:
    with tempfile.TemporaryDirectory() as tmpdir:
        tool_path = os.path.join(tmpdir, "candidate_tool.py")
        test_path = os.path.join(tmpdir, "test_candidate.py")

        with open(tool_path, "w", encoding="utf-8") as f:
            f.write(tool_code)

        runner_script = (
            "import importlib.util\n"
            "import sys\n"
            f"spec = importlib.util.spec_from_file_location('candidate_tool', {tool_path!r})\n"
            "mod = importlib.util.module_from_spec(spec)\n"
            "spec.loader.exec_module(mod)\n"
            f"{test_code}\n"
            "print('ALL_TESTS_PASSED')\n"
        )
        with open(test_path, "w", encoding="utf-8") as f:
            f.write(runner_script)

        proc = subprocess.run(
            [sys.executable, test_path],
            capture_output=True,
            text=True,
            timeout=15,
        )
        if proc.returncode == 0 and "ALL_TESTS_PASSED" in proc.stdout:
            return True, proc.stdout.strip()
        return False, (proc.stderr or proc.stdout).strip()


def build_verified_tool(task_prompt: str, max_retries: int = 3) -> ToolSpec | None:
    if not os.environ.get("GEMINI_API_KEY"):
        print("Fehler: GEMINI_API_KEY ist nicht gesetzt.")
        return None

    client = genai.Client()
    feedback = ""

    for attempt in range(1, max_retries + 1):
        prompt = (
            f"Baue ein robustes, deterministisches Python-Tool fuer diese Aufgabe:\n{task_prompt}\n"
            "Anforderungen:\n"
            "- Saubere Typen, explizite Fehlerbehandlung, keine versteckten Seiteneffekte.\n"
            "- Schreibe aussagekraeftige assert-Tests inklusive Randfaellen (leere Eingaben, ungueltige Werte).\n"
        )
        if feedback:
            prompt += f"\nVorheriger Fehler (beheben!):\n{feedback}\n"

        resp = client.models.generate_content(
            model=MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=ToolSpec,
                temperature=0.1,
            ),
        )

        spec = ToolSpec.model_validate_json(resp.text or "{}")
        ok_syntax, msg_syntax = validate_python_syntax(spec.python_code)
        if not ok_syntax:
            feedback = msg_syntax
            print(f"[Versuch {attempt}] Syntax fehlgeschlagen: {msg_syntax}")
            continue

        ok_test, msg_test = run_in_sandbox(spec.python_code, spec.unit_test_code)
        if ok_test:
            out_dir = os.path.expanduser("~/generated_tools")
            os.makedirs(out_dir, exist_ok=True)
            out_file = os.path.join(out_dir, f"{spec.tool_name}.py")
            with open(out_file, "w", encoding="utf-8") as f:
                f.write(spec.python_code)
            print(f"[Versuch {attempt}] Verifiziert und gespeichert: {out_file}")
            return spec

        feedback = msg_test
        print(f"[Versuch {attempt}] Test fehlgeschlagen:\n{msg_test}")

    print("Maximale Versuche erreicht ohne gruenen Testlauf.")
    return None
