// The cloud provider and infrastructure-as-code tool a team names on two lines
// under `## Deployment` in the space memory. Agents read the lines through the
// memory they get at each stage; this reader is the one tool-side check, used
// by doctor. It lives outside aidlc-lib.ts so the hook import closure does not
// grow.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { withoutLearnedDate } from "./aidlc-learned-date.ts";
import { GUARD_POLICY_MEMORY_LAYERS, memorySectionBody, structuredField } from "./aidlc-lib.ts";
import { activeSpace } from "./aidlc-locks.ts";

/** The cloud provider when no memory line names one. */
export const DEFAULT_CLOUD_PROVIDER = "aws";

/** The infrastructure-as-code tools each cloud provider works with, as the
 *  `## Deployment` memory lines name them. Adding a provider or a tool is an
 *  entry here plus its knowledge file beside the platform agent's. */
export const CLOUD_PROVIDER_IAC: Readonly<Record<string, readonly string[]>> = {
  aws: ["cdk", "cloudformation", "terraform"],
  azure: ["terraform"],
};

const DEPLOYMENT_HEADING = "## Deployment";
const CLOUD_PROVIDER_FIELD = "Cloud provider";
const INFRASTRUCTURE_AS_CODE_FIELD = "Infrastructure as code";

export interface PlatformChoiceLine {
  value: string;
  path: string;
}

export interface PlatformChoice {
  /** The narrowest line naming the provider; null means the default. */
  cloudProvider: PlatformChoiceLine | null;
  /** The narrowest line naming the tool; null means none is named. */
  iac: PlatformChoiceLine | null;
}

function platformWord(raw: string): string {
  return withoutLearnedDate(raw).toLowerCase().replace(/[`*_]/g, "").trim();
}

/**
 * The provider and tool the active space's memory names, each line read on its
 * own from the narrowest layer (project, team, org) that has it. A provider or
 * tool not in CLOUD_PROVIDER_IAC, or a pair it does not list, is a validation
 * error naming the file and the accepted words.
 */
export function memoryPlatformChoice(projectDir: string): PlatformChoice {
  const memoryDir = join(projectDir, "aidlc", "spaces", activeSpace(projectDir), "memory");
  const choice: PlatformChoice = { cloudProvider: null, iac: null };
  for (const layer of [...GUARD_POLICY_MEMORY_LAYERS].reverse()) {
    const path = join(memoryDir, `${layer}.md`);
    if (!existsSync(path)) continue;
    const body = memorySectionBody(readFileSync(path, "utf-8"), DEPLOYMENT_HEADING);
    const provider = structuredField(body, CLOUD_PROVIDER_FIELD);
    if (provider !== null && choice.cloudProvider === null) {
      choice.cloudProvider = { value: platformWord(provider), path };
    }
    const iac = structuredField(body, INFRASTRUCTURE_AS_CODE_FIELD);
    if (iac !== null && choice.iac === null) choice.iac = { value: platformWord(iac), path };
  }
  const provider = choice.cloudProvider?.value ?? DEFAULT_CLOUD_PROVIDER;
  const accepted = CLOUD_PROVIDER_IAC[provider];
  if (accepted === undefined) {
    throw new Error(
      `${CLOUD_PROVIDER_FIELD} "${provider}" in ${choice.cloudProvider?.path} (section: Deployment) ` +
        `is not one AI-DLC knows. Expected one of: ${Object.keys(CLOUD_PROVIDER_IAC).join(", ")}.`,
    );
  }
  if (choice.iac !== null && !accepted.includes(choice.iac.value)) {
    const known = [...new Set(Object.values(CLOUD_PROVIDER_IAC).flat())];
    const providerPath = choice.cloudProvider?.path ?? "the default";
    throw new Error(
      known.includes(choice.iac.value)
        ? `${INFRASTRUCTURE_AS_CODE_FIELD} "${choice.iac.value}" in ${choice.iac.path} does not work with ` +
          `cloud provider ${provider}${providerPath === choice.iac.path ? "" : ` (${providerPath})`}. ` +
          `For ${provider} use one of: ${accepted.join(", ")}.`
        : `${INFRASTRUCTURE_AS_CODE_FIELD} "${choice.iac.value}" in ${choice.iac.path} (section: Deployment) ` +
          `is not one AI-DLC knows. Expected one of: ${known.join(", ")}.`,
    );
  }
  return choice;
}
