/**
 * Generates a tailored, security-hardened PowerShell Active Directory Push Collector script
 * that runs inside a corporate Windows domain (zero inbound firewall ports required) and
 * pushes HMAC-SHA256 signed JSON snapshots over HTTPS TLS 1.2+ to IDENTRA's ingest API.
 */
export function buildAdCollectorPowerShellScript(opts: {
  systemId: string;
  systemName: string;
  ingestUrl: string;
  baseDn: string;
  domainFqdn: string;
}): string {
  return `<#
.SYNOPSIS
  IDENTRA On-Premises Active Directory Push Collector (${opts.systemName})
.DESCRIPTION
  Queries Active Directory OUs, Users, Computers, gMSAs, and Security/Distribution Groups
  (including group memberships), signs the JSON payload with HMAC-SHA256, and pushes it over
  HTTPS TLS 1.2+ to IDENTRA's ingest endpoint. Zero inbound firewall ports required.
.SECURITY
  NEVER hardcode the ingest secret in this file. Store it in Windows Credential Manager or set:
    $env:IDENTRA_INGEST_SECRET = "<your-64-char-vault-hmac-secret>"
#>
[CmdletBinding()]
param(
  [string] $IngestUrl = "${opts.ingestUrl}",
  [string] $SearchBase = "${opts.baseDn}",
  [string] $Server = "${opts.domainFqdn}",
  [switch] $SaveJsonOnly,
  [string] $OutputPath = ".\\identra-ad-export.json"
)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

Import-Module ActiveDirectory

Write-Host "[IDENTRA] Collecting Active Directory objects from $SearchBase ($Server)..." -ForegroundColor Cyan

$objects = New-Object System.Collections.Generic.List[object]

# 1. Organizational Units
Get-ADOrganizationalUnit -Filter * -SearchBase $SearchBase -Server $Server -Properties description | ForEach-Object {
  $objects.Add([PSCustomObject]@{
    distinguishedName = $_.DistinguishedName
    objectGUID        = $_.ObjectGUID.ToString()
    objectClass       = @('top', 'organizationalUnit')
    ou                = $_.Name
    description       = $_.Description
  })
}

# 2. Users, Admins, Service Accounts & Contractors
$userProps = @(
  'sAMAccountName','userPrincipalName','mail','employeeID','employeeType',
  'givenName','sn','department','title','manager','description',
  'userAccountControl','adminCount','lastLogonTimestamp','servicePrincipalName','memberOf'
)
Get-ADUser -Filter * -SearchBase $SearchBase -Server $Server -Properties $userProps | ForEach-Object {
  $objects.Add([PSCustomObject]@{
    distinguishedName    = $_.DistinguishedName
    objectGUID           = $_.ObjectGUID.ToString()
    objectClass          = @('top', 'person', 'organizationalPerson', 'user')
    sAMAccountName       = $_.SamAccountName
    userPrincipalName    = $_.UserPrincipalName
    mail                 = $_.mail
    employeeID           = $_.employeeID
    employeeType         = $_.employeeType
    givenName            = $_.GivenName
    sn                   = $_.Surname
    department           = $_.Department
    title                = $_.Title
    manager              = $_.Manager
    description          = $_.Description
    userAccountControl   = [int]$_.userAccountControl
    adminCount           = if ($null -ne $_.adminCount) { [int]$_.adminCount } else { 0 }
    lastLogonTimestamp   = if ($_.lastLogonTimestamp) { [DateTime]::FromFileTimeUtc($_.lastLogonTimestamp).ToString('o') } else { $null }
    servicePrincipalName = @($_.servicePrincipalName)
    memberOf             = @($_.MemberOf)
  })
}

# 3. Computer & Endpoint Identities
$compProps = @('sAMAccountName','dNSHostName','operatingSystem','userAccountControl','lastLogonTimestamp','memberOf','description')
Get-ADComputer -Filter * -SearchBase $SearchBase -Server $Server -Properties $compProps | ForEach-Object {
  $objects.Add([PSCustomObject]@{
    distinguishedName  = $_.DistinguishedName
    objectGUID         = $_.ObjectGUID.ToString()
    objectClass        = @('top', 'person', 'organizationalPerson', 'user', 'computer')
    sAMAccountName     = $_.SamAccountName
    dNSHostName        = $_.DNSHostName
    operatingSystem    = $_.OperatingSystem
    description        = $_.Description
    userAccountControl = [int]$_.userAccountControl
    lastLogonTimestamp = if ($_.lastLogonTimestamp) { [DateTime]::FromFileTimeUtc($_.lastLogonTimestamp).ToString('o') } else { $null }
    memberOf           = @($_.MemberOf)
  })
}

# 4. Security & Distribution Groups + Memberships
Get-ADGroup -Filter * -SearchBase $SearchBase -Server $Server -Properties groupType,managedBy,description,adminCount,member | ForEach-Object {
  $objects.Add([PSCustomObject]@{
    distinguishedName = $_.DistinguishedName
    objectGUID        = $_.ObjectGUID.ToString()
    objectClass       = @('top', 'group')
    cn                = $_.Name
    sAMAccountName    = $_.SamAccountName
    groupType         = [int]$_.groupType
    adminCount        = if ($null -ne $_.adminCount) { [int]$_.adminCount } else { 0 }
    managedBy         = $_.ManagedBy
    description       = $_.Description
    member            = @($_.member)
  })
}

$payloadObj = [PSCustomObject]@{
  systemId   = "${opts.systemId}"
  domainFqdn = $Server
  exportedAt = (Get-Date).ToUniversalTime().ToString('o')
  objects    = $objects
}

$jsonBody = $payloadObj | ConvertTo-Json -Depth 6 -Compress

if ($SaveJsonOnly) {
  $jsonBody | Out-File -FilePath $OutputPath -Encoding utf8
  Write-Host "[IDENTRA] Saved $($objects.Count) objects to $OutputPath (ready for manual UI upload)." -ForegroundColor Green
  return
}

$secret = $env:IDENTRA_INGEST_SECRET
if ([string]::IsNullOrWhiteSpace($secret)) {
  throw "Set IDENTRA_INGEST_SECRET environment variable with the HMAC key generated in IDENTRA AD Onboarding Studio before pushing."
}

$timestamp = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds().ToString()
$hmac = New-Object System.Security.Cryptography.HMACSHA256
$hmac.Key = [Text.Encoding]::UTF8.GetBytes($secret)
$sigBytes = $hmac.ComputeHash([Text.Encoding]::UTF8.GetBytes("$timestamp.$jsonBody"))
$signatureHex = ($sigBytes | ForEach-Object { $_.ToString('x2') }) -join ''

$headers = @{
  'Content-Type'          = 'application/json'
  'X-Identra-Timestamp'   = $timestamp
  'X-Identra-Signature'   = "sha256=$signatureHex"
}

Write-Host "[IDENTRA] Pushing $($objects.Count) signed AD objects to $IngestUrl..." -ForegroundColor Cyan
$resp = Invoke-RestMethod -Method Post -Uri $IngestUrl -Headers $headers -Body ([Text.Encoding]::UTF8.GetBytes($jsonBody))
Write-Host "[IDENTRA] Import committed: Run $($resp.runCode) · Accounts: $($resp.summary.accounts) · Resources: $($resp.summary.resources) · Assignments: $($resp.summary.assignments) · Orphans: $($resp.summary.orphanedAccounts)" -ForegroundColor Green
`;
}
