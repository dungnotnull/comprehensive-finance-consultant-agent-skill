# scripts/push.ps1
# ------------------------------------------------------------------
# Helper to initialize, commit, and push this skill to a GitHub remote.
#
# This script is intentionally NOT run by the build/CI. Run it manually from
# the repo root once you are ready to publish:
#
#     pwsh scripts/push.ps1
#     pwsh scripts/push.ps1 -RemoteUrl https://github.com/you/your-repo.git
#     pwsh scripts/push.ps1 -NoForce    # use a normal push (no --force)
#
# Safety:
#   - Refuses to run if node_modules/dist would be staged (relies on .gitignore).
#   - Defaults to --force for a clean first-publish; pass -NoForce to avoid it.
#   - Never stores or sends credentials; git uses your configured auth.
# ------------------------------------------------------------------

[CmdletBinding()]
param(
  [string]$RemoteUrl = "https://github.com/dungnotnull/comprehensive-finance-consultant-agent-skill.git",
  [string]$Branch = "main",
  [switch]$NoForce,
  [string]$CommitMessageFile = "COMMIT_MESSAGE.txt"
)

$ErrorActionPreference = "Stop"

function Step($msg) { Write-Host "==> $msg" -ForegroundColor Cyan }

# 0. Sanity: ensure we are at a repo root with the expected files.
if (-not (Test-Path "package.json") -or -not (Test-Path "SKILL.md")) {
  throw "Run this script from the skill repository root (package.json + SKILL.md expected)."
}
if (-not (Test-Path ".gitignore")) {
  throw ".gitignore missing; refusing to commit without ignoring node_modules/dist."
}

# 1. Init if needed.
if (-not (Test-Path ".git")) {
  Step "git init (branch $Branch)"
  git init -b $Branch
} else {
  Step "existing repo detected"
  git rev-parse --is-inside-work-tree | Out-Null
}

# 2. Configure the remote.
$remoteName = "origin"
$existing = git remote get-url $remoteName 2>$null
if ($existing -and $existing -ne $RemoteUrl) {
  Step "updating remote origin -> $RemoteUrl"
  git remote set-url $remoteName $RemoteUrl
} elseif (-not $existing) {
  Step "adding remote origin -> $RemoteUrl"
  git remote add $remoteName $RemoteUrl
}

# 3. Stage everything (respecting .gitignore).
Step "staging files"
git add -A

# 4. Guard: never let build artifacts sneak in.
$stagedBad = git diff --cached --name-only | Select-String -Pattern '^(node_modules|dist)/'
if ($stagedBad) {
  Write-Error "Refusing to commit: node_modules/ or dist/ are staged. Check .gitignore."
  exit 1
}

# 5. Commit (allow re-running safely).
$msgArg = if (Test-Path $CommitMessageFile) { "-F $CommitMessageFile" } else { "-m `"feat: finance consultant skill (v1.2.0)`"" }
$hasChanges = (git status --porcelain)
if (-not $hasChanges) {
  Step "nothing to commit (clean tree)"
} else {
  Step "committing"
  if (Test-Path $CommitMessageFile) {
    git commit -F $CommitMessageFile
  } else {
    git commit -m "feat: comprehensive personal finance consultant skill (v1.2.0)"
  }
}

# 6. Push.
$pushArgs = @("push", "-u")
if (-not $NoForce) { $pushArgs += "--force" }
$pushArgs += @($remoteName, $Branch)
Step ("pushing: git " + ($pushArgs -join " "))
git @pushArgs

Write-Host ""
Write-Host "Done. Your skill is on $Branch at $RemoteUrl" -ForegroundColor Green
