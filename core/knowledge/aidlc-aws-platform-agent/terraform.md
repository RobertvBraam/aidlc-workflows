# Terraform Practices

## Purpose
Applies when the project's memory names `**Infrastructure as code**: terraform` under `## Deployment`, on any cloud provider. It replaces `cdk-best-practices.md` for designing and reviewing infrastructure code: CDK constructs become Terraform modules, stacks become root modules, `cdk synth` and `cdk diff` become `terraform validate` and `terraform plan`.

## Layout

```
infra/
  modules/
    network/        # reusable, no provider or backend block
    app/
  envs/
    dev/            # one root module per environment
      main.tf
      backend.tf
      terraform.tfvars
    prod/
```

- One root module per environment (or per environment and layer: network, data, app) so each applies, plans and fails on its own, the way separate CDK stacks do.
- Modules take inputs and return outputs; they never configure a provider or a backend. Pass values between roots through outputs read with a `terraform_remote_state` data source or through a shared lookup (a Key Vault or SSM parameter), never by hard-coding IDs.
- Prefer folders per environment over Terraform workspaces: the difference between environments stays visible in the code.

## Providers and Versions

- Pin Terraform with `required_version` and every provider in `required_providers` with `~>` on the minor version.
- Commit `.terraform.lock.hcl` so every machine and CI run uses the same provider builds.
- AWS: the `hashicorp/aws` provider; set `default_tags` on the provider for the cost allocation tags.
- Azure: the `hashicorp/azurerm` provider with its `features {}` block and an explicit `subscription_id`; there are no provider-level default tags, so keep the tag map in a `locals` block and pass it to every resource.

## State

- Remote state only, one state file per root module, with locking.
- AWS: the `s3` backend with `use_lockfile = true` on a versioned, encrypted bucket that blocks public access.
- Azure: the `azurerm` backend on a storage account with blob versioning, soft delete and no public access; locking uses blob leases.
- The state holds secrets in plain text: restrict who can read it, and never commit it.

## Secrets and Inputs

- No secret in `.tf` or `.tfvars` files. Read it at apply time from Key Vault or Secrets Manager with a data source, or let the platform generate it (`random_password` stored straight into the vault), and mark variables and outputs that carry one as `sensitive = true`.
- Validate inputs with `validation` blocks on variables (allowed SKUs, naming patterns, CIDR ranges).

## Naming and Tags

- Build names in `locals` from workload, environment and region so every resource follows one pattern.
- Tag every resource with workload, environment, owner and cost centre.

## Checks

| Check | Command | Where it runs |
|---|---|---|
| Format | `terraform fmt -check -recursive` | Build and Test |
| Validity | `terraform init -backend=false` then `terraform validate` | Build and Test |
| Lint | `tflint` with the provider's ruleset | Build and Test |
| Policy and security | `checkov -d .` or `trivy config .` | Build and Test |
| Behaviour | `terraform test` with `.tftest.hcl` files (plan-only runs for modules) | Code Generation's unit tests |
| Change preview | `terraform plan -out=tfplan` | CI on every change; attached to the review |
| Apply | `terraform apply tfplan` | Environment Provisioning, only the plan that was reviewed |

Terraform has no line-coverage tool: say so in the plan rather than reporting a figure.

## Changing Live Infrastructure

- Read every `plan` for destroy and replace actions before applying; a replace on a database or storage account needs `lifecycle { prevent_destroy = true }` or an explicit decision.
- Bring existing resources under Terraform with `import` blocks, and renamed resources with `moved` blocks, so neither is destroyed and recreated.
- Detect drift with a scheduled `terraform plan -detailed-exitcode`; exit code 2 means the live resources no longer match the code.
