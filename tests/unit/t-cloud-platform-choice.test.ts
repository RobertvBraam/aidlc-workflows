// covers: function:memoryPlatformChoice, function:platformChoiceDoctorCheck
//
// The cloud provider and infrastructure-as-code tool a team names on two lines
// under `## Deployment` in the space memory. Each line is read on its own from
// the narrowest layer that has it; no line means AWS, the shipped default, and
// doctor shows no row. A provider or tool AI-DLC does not know, or a pair that
// does not work together (Azure with CDK), fails doctor naming the file and the
// accepted words.
import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CLOUD_PROVIDER_IAC, memoryPlatformChoice } from "../../core/tools/aidlc-platform-choice.ts";
import { platformChoiceDoctorCheck } from "../../core/tools/aidlc-doctor.ts";

const projects: string[] = [];

afterEach(() => {
  for (const dir of projects.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function projectWithMemory(layers: Partial<Record<"org" | "team" | "project", string>>): string {
  const dir = mkdtempSync(join(tmpdir(), "aidlc-platform-"));
  projects.push(dir);
  const memory = join(dir, "aidlc", "spaces", "default", "memory");
  mkdirSync(memory, { recursive: true });
  for (const [layer, deployment] of Object.entries(layers)) {
    writeFileSync(join(memory, `${layer}.md`), `# Rules\n\n## Deployment\n\n${deployment}\n\n## Code Style\n\nNone.\n`);
  }
  return dir;
}

describe("memoryPlatformChoice", () => {
  test("no Deployment lines leave the AWS default and doctor shows no row", () => {
    const dir = projectWithMemory({ org: "We deploy on merge to staging." });
    expect(memoryPlatformChoice(dir)).toEqual({ cloudProvider: null, iac: null });
    expect(platformChoiceDoctorCheck(dir)).toBeNull();
  });

  test("lines inside an HTML comment are examples, not a choice", () => {
    const dir = projectWithMemory({ project: "<!-- - **Cloud provider**: azure -->" });
    expect(memoryPlatformChoice(dir)).toEqual({ cloudProvider: null, iac: null });
  });

  test("a project's lines are read with bold, backticks and any case", () => {
    const dir = projectWithMemory({
      project: "- **Cloud provider**: `Azure`\n- **Infrastructure as code**: Terraform",
    });
    const choice = memoryPlatformChoice(dir);
    expect(choice.cloudProvider?.value).toBe("azure");
    expect(choice.iac?.value).toBe("terraform");
    expect(choice.iac?.path).toMatch(/project\.md$/);
    expect(platformChoiceDoctorCheck(dir)).toEqual({
      pass: true,
      label: "Cloud platform: azure, infrastructure as code terraform",
    });
  });

  test("each line comes from the narrowest layer that has it", () => {
    const dir = projectWithMemory({
      org: "- **Cloud provider**: aws\n- **Infrastructure as code**: cdk",
      team: "- **Cloud provider**: azure",
      project: "- **Infrastructure as code**: terraform",
    });
    const choice = memoryPlatformChoice(dir);
    expect(choice.cloudProvider?.value).toBe("azure");
    expect(choice.cloudProvider?.path).toMatch(/team\.md$/);
    expect(choice.iac?.value).toBe("terraform");
    expect(choice.iac?.path).toMatch(/project\.md$/);
  });

  test("a provider with no tool named passes and says Infrastructure Design chooses it", () => {
    const dir = projectWithMemory({ team: "- **Cloud provider**: azure" });
    expect(platformChoiceDoctorCheck(dir)?.label).toBe(
      "Cloud platform: azure, infrastructure as code not named, chosen in Infrastructure Design",
    );
  });

  test("Terraform on the AWS default is a valid pair", () => {
    const dir = projectWithMemory({ project: "- **Infrastructure as code**: terraform" });
    expect(platformChoiceDoctorCheck(dir)).toEqual({
      pass: true,
      label: "Cloud platform: aws, infrastructure as code terraform",
    });
  });

  test("Azure with CDK fails naming the file and the tools Azure works with", () => {
    const dir = projectWithMemory({
      project: "- **Cloud provider**: azure\n- **Infrastructure as code**: cdk",
    });
    expect(() => memoryPlatformChoice(dir)).toThrow(
      /Infrastructure as code "cdk" in .*project\.md does not work with cloud provider azure \(.*project\.md\)\. For azure use one of: terraform\./,
    );
    const check = platformChoiceDoctorCheck(dir);
    expect(check?.pass).toBe(false);
    expect(check?.severity).toBeUndefined();
    expect(check?.fix).toMatch(/## Deployment/);
  });

  test("Azure with CloudFormation from a broader layer is refused too", () => {
    const dir = projectWithMemory({
      team: "- **Infrastructure as code**: cloudformation",
      project: "- **Cloud provider**: azure",
    });
    expect(() => memoryPlatformChoice(dir)).toThrow(
      /"cloudformation" in .*team\.md does not work with cloud provider azure \(.*project\.md\)/,
    );
  });

  test("an unknown provider names the providers AI-DLC knows", () => {
    const dir = projectWithMemory({ project: "- **Cloud provider**: gcp" });
    expect(() => memoryPlatformChoice(dir)).toThrow(/Cloud provider "gcp" in .*project\.md .*Expected one of: aws, azure\./);
  });

  test("an unknown tool names every tool AI-DLC knows", () => {
    const dir = projectWithMemory({ project: "- **Infrastructure as code**: bicep" });
    expect(() => memoryPlatformChoice(dir)).toThrow(
      /Infrastructure as code "bicep" .*Expected one of: cdk, cloudformation, terraform\./,
    );
  });

  test("every accepted provider and tool past the AWS default has its knowledge file", () => {
    const folder = join(import.meta.dir, "..", "..", "core", "knowledge", "aidlc-aws-platform-agent");
    const words = new Set([...Object.keys(CLOUD_PROVIDER_IAC), ...Object.values(CLOUD_PROVIDER_IAC).flat()]);
    for (const word of ["aws", "cdk", "cloudformation"]) words.delete(word);
    for (const word of words) expect(existsSync(join(folder, `${word}.md`))).toBe(true);
  });
});
