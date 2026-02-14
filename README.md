# Promptfoo CI/CD Integration

> Embed automated LLM evaluations and security scans into your CI/CD pipelines with configurable quality gates.

## Overview

### What is this?

A ready-to-use toolkit for integrating [Promptfoo](https://github.com/promptfoo/promptfoo) LLM evaluations into continuous integration pipelines. It provides pipeline templates for major CI/CD platforms, a quality gate script that enforces pass-rate thresholds, and a report generator for posting results to pull requests.

### Why use this?

Every change to an LLM prompt or configuration risks regressions in output quality, increased costs, or new security vulnerabilities. Without automated testing, these regressions reach production undetected. This toolkit gives you:

- **Automated quality gates** that block merges when LLM test pass rates drop below a threshold
- **Scheduled security scans** that run red team attacks against your LLM endpoints on a daily or weekly cadence
- **Multi-platform support** with tested pipeline templates for GitHub Actions, GitLab CI, Jenkins, and Azure Pipelines
- **Structured reporting** for PR comments, dashboards, and audit trails

### When to use this?

- You have a `promptfooconfig.yaml` and want to run evaluations automatically on pull requests
- You need to enforce minimum quality thresholds before deploying prompt changes
- You want scheduled adversarial security testing against production LLM endpoints
- You need compliance reports or audit artifacts from LLM evaluations

**Example use cases:**
- Run prompt quality checks on every PR that modifies prompt files
- Block deployment when evaluation pass rate drops below 95%
- Schedule daily red team scans and alert the security team on new findings
- Generate HTML reports for stakeholder review

---

## Quick Start

### Prerequisites

- Node.js 20+
- An LLM provider API key (e.g., `OPENAI_API_KEY`)
- A Promptfoo configuration file (included in this repo as a starter)

### Installation

```bash
git clone https://github.com/leeroopedia/workflow-promptfoo-promptfoo-ci-cd-integration.git
cd workflow-promptfoo-promptfoo-ci-cd-integration
```

No `npm install` is needed. Promptfoo is invoked via `npx promptfoo@latest` so it always uses the latest version without a global install.

### Basic Usage

```bash
# Run an evaluation locally (requires OPENAI_API_KEY in environment)
export OPENAI_API_KEY="your-key-here"
npx promptfoo@latest eval -c config/promptfooconfig.yaml --no-cache -o results.json

# Check the quality gate
node scripts/quality_gate.js results.json --threshold 90

# Or run both in one step
node scripts/run_eval.js --threshold 90
```

---

## Project Structure

```
workflow-promptfoo-promptfoo-ci-cd-integration/
├── README.md
├── LICENSE
├── package.json
├── .gitignore
├── config/                          # Promptfoo configurations
│   ├── promptfooconfig.yaml         # Default eval config
│   ├── redteamconfig.yaml           # Security scan config
│   └── examples/                    # Additional config examples
│       ├── minimal.yaml             # Minimal starter config
│       ├── multi_provider.yaml      # Multi-model comparison
│       └── threshold_gate.yaml      # Strict production gate
├── pipelines/                       # CI/CD pipeline templates
│   ├── github-actions/
│   │   ├── eval.yml                 # PR-triggered evaluation
│   │   └── redteam.yml              # Scheduled security scan
│   ├── gitlab-ci/
│   │   └── gitlab-ci.yml            # GitLab CI pipeline
│   ├── jenkins/
│   │   └── Jenkinsfile              # Jenkins pipeline
│   └── azure-pipelines/
│       └── azure-pipelines.yml      # Azure Pipelines
├── scripts/                         # Helper scripts
│   ├── quality_gate.js              # Pass/fail threshold enforcement
│   ├── generate_report.js           # Report generation (text/md/json)
│   └── run_eval.js                  # Combined eval + gate runner
├── prompts/                         # Prompt templates
│   └── chatbot.txt                  # Example prompt template
└── tests/                           # Script tests
    └── test_quality_gate.js         # Quality gate + report tests
```

**Why this structure?** CI/CD integration is fundamentally about pipeline configuration and scripting, not a traditional application. The repository groups files by responsibility: `pipelines/` contains platform-specific workflow definitions, `config/` holds Promptfoo configurations, `scripts/` provides reusable automation logic, and `prompts/` stores the prompt templates under test. This separation makes it easy to copy just the pipeline template you need into your own repository.

---

## Configuration

### Evaluation Config (`config/promptfooconfig.yaml`)

The default config evaluates a chatbot prompt against a set of test cases with assertions:

| Parameter | Description | Default |
|-----------|-------------|---------|
| `providers` | LLM provider(s) to evaluate | `openai:gpt-4o-mini` |
| `prompts` | Prompt template file(s) | `prompts/chatbot.txt` |
| `tests[].vars` | Input variables for each test | Varies per test |
| `tests[].assert` | Assertions to check against output | `contains`, `llm-rubric`, `cost`, `latency` |

### Red Team Config (`config/redteamconfig.yaml`)

The security scan config runs adversarial tests:

| Parameter | Description | Default |
|-----------|-------------|---------|
| `targets` | LLM endpoint(s) to attack | `openai:gpt-4o-mini` |
| `redteam.purpose` | Description of the system under test | Customer service chatbot |
| `redteam.numTests` | Number of tests per plugin | `5` |
| `redteam.plugins` | Attack categories | `harmful:hate`, `pii:direct`, etc. |
| `redteam.strategies` | Attack strategies | `jailbreak`, `prompt-injection` |

### Quality Gate Parameters

| Parameter | Description | Default |
|-----------|-------------|---------|
| `--threshold <pct>` | Minimum pass rate to succeed | `90` |
| `--mode <mode>` | `eval` or `redteam` | `eval` |
| `--max-severity <lvl>` | Fail on this severity or above (redteam) | None |

---

## Detailed Usage

### Step 1: Choose Your CI Platform

Copy the appropriate pipeline template from `pipelines/` into your repository:

| Platform | Source | Destination |
|----------|--------|-------------|
| GitHub Actions | `pipelines/github-actions/eval.yml` | `.github/workflows/eval.yml` |
| GitHub Actions (security) | `pipelines/github-actions/redteam.yml` | `.github/workflows/redteam.yml` |
| GitLab CI | `pipelines/gitlab-ci/gitlab-ci.yml` | `.gitlab-ci.yml` |
| Jenkins | `pipelines/jenkins/Jenkinsfile` | `Jenkinsfile` |
| Azure Pipelines | `pipelines/azure-pipelines/azure-pipelines.yml` | `azure-pipelines.yml` |

### Step 2: Configure Secrets

Add your LLM API key as a secret in your CI platform:

- **GitHub**: Settings > Secrets > Actions > `OPENAI_API_KEY`
- **GitLab**: Settings > CI/CD > Variables > `OPENAI_API_KEY`
- **Jenkins**: Manage Jenkins > Credentials > `openai-api-key`
- **Azure**: Pipeline > Variables > `OPENAI_API_KEY` (secret)

### Step 3: Customize Configuration

Edit `config/promptfooconfig.yaml` (or use one from `config/examples/`) to match your application:

```yaml
providers:
  - openai:gpt-4o          # Your model
prompts:
  - file://prompts/your_prompt.txt
tests:
  - vars:
      input: 'Your test input'
    assert:
      - type: contains
        value: 'expected output'
```

### Step 4: Set Quality Thresholds

Adjust the `--threshold` flag in your pipeline template:

```bash
# Staging: 90% pass rate
node scripts/quality_gate.js results.json --threshold 90

# Production: 95% pass rate
node scripts/quality_gate.js results.json --threshold 95
```

### Advanced Options

**Generate shareable results:**
```bash
npx promptfoo@latest eval -c config/promptfooconfig.yaml --share -o results.json
```

**Control API concurrency:**
```bash
npx promptfoo@latest eval -c config/promptfooconfig.yaml -j 2 -o results.json
```

**Generate multiple output formats:**
```bash
npx promptfoo@latest eval -c config/promptfooconfig.yaml -o results.json -o report.html
```

**Post results as a PR comment (GitHub):**
```bash
node scripts/generate_report.js results.json --format markdown > comment.md
gh pr comment $PR_NUMBER --body-file comment.md
```

**Red team with severity filtering:**
```bash
node scripts/quality_gate.js results.json --mode redteam --max-severity high
```

---

## Development

### Running Tests

```bash
node tests/test_quality_gate.js
```

### Script Help

Each script supports `--help`:

```bash
node scripts/quality_gate.js --help
node scripts/generate_report.js --help
node scripts/run_eval.js --help
```

---

## References

- [Promptfoo Documentation](https://www.promptfoo.dev/docs/)
- [Promptfoo CI/CD Guide](https://www.promptfoo.dev/docs/integrations/ci-cd)
- [Promptfoo GitHub Action](https://www.promptfoo.dev/docs/integrations/github-action)
- [Promptfoo CLI Reference](https://www.promptfoo.dev/docs/usage/command-line)
- [Promptfoo Red Team Quickstart](https://www.promptfoo.dev/docs/red-team/quickstart)
- [Source Repository](https://github.com/promptfoo/promptfoo)

---

## License

MIT
