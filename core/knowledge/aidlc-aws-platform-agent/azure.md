# Azure Platform

## Purpose
Applies when the project's memory names `**Cloud provider**: azure` under `## Deployment`. It maps the AWS services that AI-DLC's personas, knowledge and stages name to their Azure equivalents, and gives the Azure practice that replaces the AWS-only files in this folder (`cdk-best-practices.md`, `well-architected-framework.md`, `cost-optimization-patterns.md`). Write infrastructure in Terraform with the `azurerm` provider (`terraform.md`); CDK and CloudFormation only deploy to AWS.

## Service Mapping

Use the Azure column wherever a persona, knowledge file or stage names the AWS service.

| AWS (as named in AI-DLC) | Azure equivalent | Notes |
|---|---|---|
| Lambda | Azure Functions | Flex Consumption for event-driven work, Premium when cold starts or VNet access matter |
| ECS, Fargate | Azure Container Apps | App Service when the workload is one web app or API, including .NET |
| EKS | Azure Kubernetes Service (AKS) | Only when the team already runs Kubernetes |
| EC2, Auto Scaling | Virtual Machines, Virtual Machine Scale Sets | |
| API Gateway | API Management | Consumption tier for low volume |
| ALB, NLB | Application Gateway, Azure Load Balancer | Front Door for global HTTP entry |
| CloudFront | Azure Front Door | |
| Route 53 | Azure DNS, Traffic Manager | |
| VPC, subnets | Virtual Network (VNet), subnets | |
| Security groups, NACLs | Network Security Groups | |
| NAT gateway | NAT Gateway | |
| PrivateLink, VPC endpoints | Private Endpoint, Private Link | Pair with Private DNS zones |
| S3 | Blob Storage | Lifecycle management policies replace S3 lifecycle rules |
| RDS, Aurora | Azure SQL Database, Azure Database for PostgreSQL or MySQL flexible server | |
| DynamoDB | Cosmos DB | Design partition keys the way DynamoDB design picks PK and SK |
| ElastiCache | Azure Managed Redis | |
| SQS | Service Bus queues | Storage queues for simple, high-volume work |
| SNS, EventBridge | Service Bus topics, Event Grid | |
| Kinesis | Event Hubs | |
| Step Functions | Durable Functions, Logic Apps | |
| IAM roles and policies | Microsoft Entra ID, managed identities, Azure RBAC role assignments | Prefer managed identities over secrets |
| IAM Identity Center | Microsoft Entra ID | |
| Cognito | Microsoft Entra External ID | |
| Secrets Manager, SSM Parameter Store | Key Vault, App Configuration | Reference Key Vault secrets from app settings |
| KMS | Key Vault keys | Customer-managed keys where the NFRs require them |
| CloudWatch metrics, alarms, dashboards | Azure Monitor metrics, alert rules with action groups, Workbooks or Azure Managed Grafana | |
| CloudWatch Logs, Logs Insights | Log Analytics workspace, KQL queries | |
| X-Ray | Application Insights | Through the Azure Monitor OpenTelemetry distro |
| CloudWatch Evidently, AppConfig | App Configuration feature flags | |
| SSM Automation runbooks | Azure Automation runbooks | |
| AWS Incident Manager | Azure Monitor alerts and action groups | Route to the team's paging tool |
| AWS Backup | Azure Backup | |
| AWS Config | Azure Policy, Azure Resource Graph | |
| CloudTrail | Activity Log, Entra audit logs | Export both to Log Analytics |
| GuardDuty, Inspector, Security Hub | Microsoft Defender for Cloud | |
| AWS WAF | Azure Web Application Firewall | On Front Door or Application Gateway |
| Cost Explorer, Budgets | Cost Management, budgets | |
| Trusted Advisor | Azure Advisor | |
| CodePipeline, CodeBuild, CodeDeploy | GitHub Actions or Azure Pipelines | App Service deployment slots for blue-green swaps |
| ECR | Azure Container Registry | |
| Organizations, accounts | Management groups, subscriptions | |

## Structure

- **Hierarchy**: management groups, then subscriptions, then resource groups. One subscription per environment (or per workload and environment) gives the isolation AWS accounts give.
- **Resource groups** hold resources that share a lifecycle. Name them per workload and environment, for example `rg-<workload>-<env>-<region>`.
- **Regions**: pick a region with availability zones for production and use zone-redundant SKUs where the availability NFRs need them.
- **Tags**: workload, environment, owner and cost centre on every resource group; enforce them with Azure Policy.

## Azure Well-Architected Framework

Validate designs against its five pillars, the way the AWS file validates against six (Azure treats sustainability as separate guidance).

| Pillar | Focus |
|---|---|
| Reliability | Zone redundancy, health probes, backup and restore tested, retry with backoff |
| Security | Entra ID and managed identities, least-privilege RBAC, Private Endpoints, Key Vault, Defender for Cloud |
| Cost Optimization | Right-sizing, autoscale, reservations and savings plans, budgets and alerts |
| Operational Excellence | Infrastructure as code, deployment slots or revisions, Azure Monitor, runbooks |
| Performance Efficiency | Autoscale rules, caching, Front Door, load tests |

Azure Advisor scores a subscription against the same pillars; use its findings in Feedback and Optimization.

## Identity Before Provisioning or Deploying

Before applying infrastructure or deploying, check the Azure identity from your own shell: `az account show`. It prints the signed-in user or service principal, the tenant and the subscription.

- If `az` is not installed, say so in one line and go on: Terraform can authenticate without it in CI.
- If it succeeds, check the subscription is the one the environment needs. Never write the subscription ID or tenant ID into an artifact, a questions file or the audit: keep the last four characters and the subscription's display name.
- If it fails or shows the wrong subscription, ask one question that says what failed and the fix: `az login` (or `az login --use-device-code` on a machine without a browser), then `az account set --subscription <name or id>`, in a terminal whose sign-in the harness's shell can see. Check again before going on.
- In CI, sign in with OpenID Connect (workload identity federation) to a service principal or managed identity, never with a stored client secret.

## Cost

- Estimate each environment with the Azure pricing calculator and record the monthly figure per resource.
- Dev and test: consumption or free tiers, auto-shutdown on VMs, scale-to-zero on Container Apps and Functions.
- Production: reservations or an Azure savings plan for steady compute; Azure Hybrid Benefit where the licences exist.
- Set a budget with alerts on every subscription or resource group.

## Validation

- Terraform: `terraform fmt -check`, `terraform validate`, `terraform plan` (see `terraform.md`).
- Policy and best-practice scans: checkov or tflint with the azurerm ruleset in CI.
- Drift: a scheduled `terraform plan` that fails on changes; Azure Policy for configuration rules.
