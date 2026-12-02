#!/usr/bin/env python3
"""Check that the documentation agrees with the repository.

Why this exists: on 2026-11-23 three documents each stated a different "current"
state of the same project — PENDENCIAS.md said 37 suites, ORDEM.md said 632
checks, COVERAGE.md said 550 — and all three were wrong in the same week. None
of them was lying when written; prose just does not get recomputed. The README
had already solved this for its own numbers by refusing to hold any; this script
is that policy applied to the rest, and enforced rather than promised.

What it checks, and why each one earns its line:

  1. A file path mentioned in backticks exists.  A document that points at
     `tools/DEBUG.md` sends the reader to nothing.
  2. A commit hash mentioned exists in git.     A doc that cites a commit that
     was rebased away is worse than one that cites none.
  3. A test script mentioned exists.            "run tests/x-test.mjs" that
     404s costs the reader the whole session.
  4. The port the docs tell you to serve on is the port the tests use.  The
     README said 8000 while all 45 suites connected to 8001 — following the
     instructions made every suite fail on its first line, and the failure
     looked like a code problem.
  5. The numbers in TESTING.md match the numbers in the table above them.
     tools/test_table.py computes the total; this checks the sentence and the
     rows tell the same story, so a hand-edited sentence cannot drift.
  6. No document carries a "current state" count that disagrees with the other
     documents.  Two files, two numbers, one is wrong.  The CHANGELOG is exempt
     on purpose: each of its entries was true when written, and rewriting
     history to match today would destroy the only record of how the project
     got here.

Exit code 1 on any finding. `--quiet` prints only the summary.
"""
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
TESTS = ROOT / 'tests'

# The documents that describe the present. The CHANGELOG is history, and
# docs/arquivo/ is a museum: neither is checked for "current state", though their
# file and commit references are still checked.
PRESENT = ['README.md', 'TESTING.md', 'PENDENCIAS.md', 'ORDEM.md', 'COVERAGE.md',
           'OBJETIVO.md', 'INKARNATE.md', 'ART-STYLE.md', 'CONCORRENTES.md']
DOCS = PRESENT + ['CHANGELOG.md']

findings = []


def note(doc, line, msg):
    findings.append(f'{doc}:{line}: {msg}')


def text_of(doc):
    p = ROOT / doc
    return p.read_text().splitlines() if p.exists() else []


def git_has(sha):
    return subprocess.run(['git', 'cat-file', '-e', sha], cwd=ROOT,
                          capture_output=True).returncode == 0


# ---------- 1-3. references resolve ----------
PROPOSALS = re.compile(r'(não vale|criar|Criar|seria|would|a fazer)', re.I)
for doc in DOCS:
    for i, line in enumerate(text_of(doc), 1):
        for ref in re.findall(r'`((?:src|tests|tools)/[A-Za-z0-9_.\-]+)`', line):
            if not (ROOT / ref).exists() and not PROPOSALS.search(line):
                note(doc, i, f'refers to {ref}, which does not exist')
        # A hash is only a hash next to a word that makes it one. Bare hex words
        # in Portuguese prose ("acabada", "facada") matched the first version of
        # this check and produced a false finding on a document nobody touched.
        for sha in set(re.findall(r'(?:commit|`)\s*([0-9a-f]{7,40})\b', line)):
            if not git_has(sha):
                note(doc, i, f'cites commit {sha}, which is not in this repo')
        for suite in re.findall(r'(tests/[a-z0-9\-]+-test\.mjs)', line):
            if not (ROOT / suite).exists():
                note(doc, i, f'tells the reader to run {suite}, which does not exist')

# ---------- 4. the port the docs name is the port the suites use ----------
ports_in_tests = set()
for f in TESTS.glob('*-test.mjs'):
    ports_in_tests |= set(re.findall(r'127\.0\.0\.1:(\d+)', f.read_text()))
for doc in PRESENT:
    for i, line in enumerate(text_of(doc), 1):
        for port in re.findall(r'http\.server (\d+)', line):
            if ports_in_tests and port not in ports_in_tests:
                note(doc, i, f'serves on port {port}; every suite connects to '
                             f'{", ".join(sorted(ports_in_tests))}')

# ---------- 5. TESTING.md's sentence matches its table ----------
testing = text_of('TESTING.md')
rows = [ln for ln in testing if re.match(r'\| `[a-z0-9\-]+-test\.mjs` \| \d+ \|', ln)]
table_total = sum(int(re.search(r'\| (\d+) \|', ln).group(1)) for ln in rows)
for i, line in enumerate(testing, 1):
    m = re.search(r'\*\*Total: (\d+) verificações em (\d+) suítes\.\*\*', line)
    if m:
        said_total, said_suites = int(m.group(1)), int(m.group(2))
        if said_total != table_total:
            note('TESTING.md', i, f'says {said_total} checks; its own table adds to {table_total}')
        if said_suites != len(rows):
            note('TESTING.md', i, f'says {said_suites} suites; its own table lists {len(rows)}')

# ---------- 6. "current state" counts agree with the measured table ----------
# The truth is not a vote among the documents. It is TESTING.md's generated
# table, which tools/test_table.py writes by reading each suite's own summary
# line. A sentence saying "37 suítes" is checked against that number, not
# against the other sentences: on the day this was written three documents
# disagreed and all three were wrong, so majority is not evidence.

# Shapes that are NOT a claim about the whole project, though a regex sees one:
#   "N verificações em M suítes"  — the table sentence, checked in section 5
#   "a suíte `x` tem N" / "`x`: N" — a measurement of ONE suite, and correct
# The rule, learned by writing it wrong three times: a bare "27 verificações" is
# almost always a figure about ONE suite ("the a11y suite has 27"), and the
# suite is correct. A claim about the whole project names a SUITE COUNT, and
# when it also gives a check count it gives it on the same line. So this scan
# looks for "N suítes" and, on the same line, any "M verificações" that must
# agree with the table. Everything else is a per-suite narrative and is left
# alone rather than guessed at.
SUITE_CLAIM = re.compile(r'\b(\d+)\s+su[íi]tes\b')
CHECK_CLAIM = re.compile(r'\b(\d+)\s+verificações\b')
# Shapes that look like a project-wide claim and are not one:
AUTOTEST = re.compile(r'Autoteste embutido|Run Self-Test')
# "Base da varredura" and "quando o documento foi escrito" are how a snapshot
# document names its own date. They are the opposite of a present-tense claim.
STATED_HISTORY = re.compile(r'~~|FEITO em|MEDIDO E FECHADO|era \d|antes eram|original foi'
                            r'|dizia|Base da varredura|quando o documento foi escrito'
                            r'|naquela data|Placar')

for doc in PRESENT:
    for i, line in enumerate(text_of(doc), 1):
        low = line.strip()
        if low.startswith('>') or AUTOTEST.search(line) or STATED_HISTORY.search(line):
            continue
        suites = SUITE_CLAIM.search(line)
        if not suites:
            continue                      # not a claim about the whole project
        if int(suites.group(1)) != len(rows):
            note(doc, i, f'says {suites.group(1)} suítes; the measured table says {len(rows)}'
                         f' — {low[:90]}')
        for m in CHECK_CLAIM.finditer(line):
            if int(m.group(1)) != table_total:
                note(doc, i, f'says {m.group(1)} verificações; the measured table says '
                             f'{table_total} — {low[:90]}')

# ---------- report ----------
quiet = '--quiet' in sys.argv
if findings:
    for f in findings:
        print('DOC ' + f)
    print(f'\ndocaudit: {len(findings)} contradiction(s) between the docs and the repo.')
    sys.exit(1)
print(f'docaudit: {len(DOCS)} documents agree with the repo.')
