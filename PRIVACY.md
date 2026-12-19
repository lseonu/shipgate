# ShipGate privacy policy

ShipGate is a Jira app built on Atlassian Forge. This page explains what it stores and where.

## What ShipGate reads

ShipGate reads Jira data as the signed-in user: projects, fix versions, and the issues in a version (status, priority, assignee, labels, issue links, flags and description). It can only see what that user can see in Jira. It does not keep copies of issues.

## What ShipGate stores

ShipGate stores the following in Forge storage, inside the Atlassian site where it is installed:

- **Project policy:** which checks block, warn or are off, and the rule settings for that project.
- **Waivers and their audit log:** for each waived check, the Atlassian account ID of the person who waived or revoked it, the time, and the reason they typed.
- **Readiness history:** the time, verdict and readiness percentage of recent evaluations of each fix version.

Atlassian account IDs in waivers are personal data. ShipGate stores no names, email addresses or other profile details; Jira shows the name for an account ID when the page is viewed.

## What ShipGate sends elsewhere

Nothing. ShipGate has no servers of its own, makes no calls outside Atlassian, uses no analytics or tracking, and sends no data to AI services. It runs on Atlassian's infrastructure (Runs on Atlassian).

## Deleting data

Uninstalling ShipGate from a site removes its Forge storage under Atlassian's Forge data retention rules. To have a waiver record removed sooner, open an issue at the link below.

## Contact

Questions or requests: <https://github.com/lseonu/shipgate/issues>
