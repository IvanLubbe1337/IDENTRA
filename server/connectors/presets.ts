import type { ObjectCategoryRuleInput, SystemMappingRuleInput } from '../ad/categorizer';
import type { ApiAuthConfig } from './authResolver';
import type { PaginationStrategy } from './paginator';

export type ApiProvisioningOperation =
  | 'Create Account'
  | 'Update Account'
  | 'Disable Account'
  | 'Enable Account'
  | 'Delete Account'
  | 'Grant Entitlement'
  | 'Revoke Entitlement';

export interface ApiEndpointConfig {
  enabled: boolean;
  path: string;
  itemsPath: string; // e.g. 'value', 'Resources', 'data', '$'
  pagination: PaginationStrategy;
  pageSize: number;
  maxPages: number;
  sourceObjectType: string; // e.g. 'user', 'group', 'directoryRole', 'subscribedSku'
  cursorResponsePath?: string;
  cursorQueryParam?: string;
  pageQueryParam?: string;
  limitQueryParam?: string;
  /** Optional nested sub-endpoint per resource to fetch members (e.g. '/groups/{{id}}/members?$select=id,userPrincipalName') */
  membersSubEndpointPath?: string;
  membersItemsPath?: string;
}

export interface ProvisioningOperationTemplate {
  enabled: boolean;
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  pathTemplate: string;
  headers?: Record<string, string>;
  bodyTemplate?: Record<string, unknown> | null;
  /** Optional path to extract created account externalId from JSON response */
  responseExternalIdPath?: string;
  description: string;
}

export interface ApiConnectorConfig {
  presetId: 'entra-id' | 'scim' | 'rest-api';
  baseUrl: string;
  allowPrivateNetwork?: boolean;
  auth: ApiAuthConfig;
  testEndpointPath: string;
  importEndpoints: {
    accounts: ApiEndpointConfig;
    resources: ApiEndpointConfig;
    /** Optional additional resource endpoints (e.g., Entra Directory Roles & License SKUs) */
    extraResources?: ApiEndpointConfig[];
    /** Optional dedicated assignments endpoint */
    assignments?: ApiEndpointConfig;
  };
  assignmentDiscovery: {
    /** JSONPath on account objects containing granted resource IDs (e.g. 'assignedLicenses[*].skuId' or 'groups[*].value') */
    accountResourceIdsPath?: string;
    /** JSONPath on resource objects containing member account IDs (e.g. 'members[*].value' or '_members[*].id') */
    resourceMemberIdsPath?: string;
    /** For dedicated assignment endpoint */
    assignmentAccountIdPath?: string;
    assignmentResourceIdPath?: string;
  };
  provisioning: {
    operations: Record<ApiProvisioningOperation, ProvisioningOperationTemplate>;
  };
}

export interface ApiConnectorPreset {
  id: 'entra-id' | 'scim' | 'rest-api';
  name: string;
  subtitle: string;
  connectorType: 'entra-id' | 'scim' | 'rest-api';
  defaultCategory: string;
  requiredSecrets: { key: string; label: string; placeholder: string }[];
  config: ApiConnectorConfig;
  categories: ObjectCategoryRuleInput[];
  mappings: SystemMappingRuleInput[];
  sampleSnapshot: {
    accounts: Record<string, unknown>[];
    resources: Record<string, unknown>[];
    assignments?: Record<string, unknown>[];
  };
}

/* ========================================================================== */
/* 1. Microsoft Entra ID / Microsoft Graph Preset                             */
/* ========================================================================== */

export const ENTRA_ID_PRESET: ApiConnectorPreset = {
  id: 'entra-id',
  name: 'Microsoft Entra ID (Microsoft Graph)',
  subtitle:
    'OAuth 2.0 Client Credentials against Graph v1.0 for Users, Security/M365 Groups, Tier-0 Directory Roles, License SKUs, and live account/membership provisioning.',
  connectorType: 'entra-id',
  defaultCategory: 'IdP',
  requiredSecrets: [
    {
      key: 'client_secret',
      label: 'Entra App Registration Client Secret',
      placeholder: 'Enter Azure AD App Registration secret value...',
    },
  ],
  config: {
    presetId: 'entra-id',
    baseUrl: 'https://graph.microsoft.com/v1.0',
    allowPrivateNetwork: false,
    auth: {
      type: 'oauth2_client_credentials',
      entraTenantId: '',
      tokenUrl: '',
      clientId: '',
      scope: 'https://graph.microsoft.com/.default',
      extraHeaders: { ConsistencyLevel: 'eventual' },
    },
    testEndpointPath: '/organization?$select=id,displayName,verifiedDomains&$top=1',
    importEndpoints: {
      accounts: {
        enabled: true,
        path: '/users?$select=id,displayName,userPrincipalName,mail,givenName,surname,jobTitle,department,employeeId,accountEnabled,userType,createdDateTime,assignedLicenses&$top=100',
        itemsPath: 'value',
        pagination: 'odata_next_link',
        pageSize: 100,
        maxPages: 50,
        sourceObjectType: 'user',
      },
      resources: {
        enabled: true,
        path: '/groups?$select=id,displayName,description,mailEnabled,securityEnabled,groupTypes,membershipRule&$top=100',
        itemsPath: 'value',
        pagination: 'odata_next_link',
        pageSize: 100,
        maxPages: 50,
        sourceObjectType: 'group',
        membersSubEndpointPath: '/groups/{{id}}/members?$select=id,userPrincipalName,displayName&$top=100',
        membersItemsPath: 'value',
      },
      extraResources: [
        {
          enabled: true,
          path: '/directoryRoles?$select=id,displayName,description,roleTemplateId',
          itemsPath: 'value',
          pagination: 'odata_next_link',
          pageSize: 100,
          maxPages: 10,
          sourceObjectType: 'directoryRole',
          membersSubEndpointPath: '/directoryRoles/{{id}}/members?$select=id,userPrincipalName,displayName',
          membersItemsPath: 'value',
        },
        {
          enabled: true,
          path: '/subscribedSkus',
          itemsPath: 'value',
          pagination: 'none',
          pageSize: 100,
          maxPages: 5,
          sourceObjectType: 'subscribedSku',
        },
      ],
    },
    assignmentDiscovery: {
      accountResourceIdsPath: 'assignedLicenses[*].skuId',
      resourceMemberIdsPath: '_members[*].id',
    },
    provisioning: {
      operations: {
        'Create Account': {
          enabled: true,
          method: 'POST',
          pathTemplate: '/users',
          responseExternalIdPath: 'id',
          description: 'Create a new Microsoft Entra ID cloud user via Graph POST /v1.0/users',
          bodyTemplate: {
            accountEnabled: true,
            displayName: '{{identity.displayName}}',
            mailNickname: '{{mapped.mailNickname}}',
            userPrincipalName: '{{identity.upn}}',
            givenName: '{{identity.firstName}}',
            surname: '{{identity.lastName}}',
            jobTitle: '{{identity.title}}',
            department: '{{identity.department}}',
            employeeId: '{{identity.employeeNumber}}',
            passwordProfile: {
              forceChangePasswordNextSignIn: true,
              password: '{{generatedPassword}}',
            },
          },
        },
        'Update Account': {
          enabled: true,
          method: 'PATCH',
          pathTemplate: '/users/{{account.externalId}}',
          description: 'Update user profile attributes (title, department, displayName) via Graph PATCH',
          bodyTemplate: {
            displayName: '{{identity.displayName}}',
            jobTitle: '{{identity.title}}',
            department: '{{identity.department}}',
            employeeId: '{{identity.employeeNumber}}',
          },
        },
        'Disable Account': {
          enabled: true,
          method: 'PATCH',
          pathTemplate: '/users/{{account.externalId}}',
          description: 'Disable sign-in on Entra ID user (accountEnabled: false)',
          bodyTemplate: { accountEnabled: false },
        },
        'Enable Account': {
          enabled: true,
          method: 'PATCH',
          pathTemplate: '/users/{{account.externalId}}',
          description: 'Re-enable sign-in on Entra ID user (accountEnabled: true)',
          bodyTemplate: { accountEnabled: true },
        },
        'Delete Account': {
          enabled: true,
          method: 'DELETE',
          pathTemplate: '/users/{{account.externalId}}',
          description: 'Soft-delete Entra ID user into deleted items container',
          bodyTemplate: null,
        },
        'Grant Entitlement': {
          enabled: true,
          method: 'POST',
          pathTemplate: '/groups/{{resource.externalId}}/members/$ref',
          description: 'Add Entra ID directoryObject to target Security/M365 Group via Graph $ref',
          bodyTemplate: {
            '@odata.id': 'https://graph.microsoft.com/v1.0/directoryObjects/{{account.externalId}}',
          },
        },
        'Revoke Entitlement': {
          enabled: true,
          method: 'DELETE',
          pathTemplate: '/groups/{{resource.externalId}}/members/{{account.externalId}}/$ref',
          description: 'Remove Entra ID user from target Security/M365 Group via Graph $ref',
          bodyTemplate: null,
        },
      },
    },
  },
  categories: [
    {
      priority: 10,
      name: 'Entra Guest / B2B External User',
      description: 'External B2B guest identities invited into Entra ID tenant',
      ldapObjectClass: 'user',
      predicatesJson: [{ attribute: 'userType', operator: 'equals', value: 'Guest' }],
      targetEntity: 'account',
      categoryCode: 'contractor',
      defaultSensitivity: 'High',
      autoCreateIdentity: false,
      enabled: true,
    },
    {
      priority: 20,
      name: 'Entra Privileged Admin User',
      description: 'Dedicated cloud admin accounts (adm./admin UPN prefix or privileged tag)',
      ldapObjectClass: 'user',
      predicatesJson: [{ attribute: 'userPrincipalName', operator: 'starts_with', value: 'adm' }],
      targetEntity: 'account',
      categoryCode: 'privileged_admin',
      defaultSensitivity: 'Critical',
      autoCreateIdentity: false,
      enabled: true,
    },
    {
      priority: 30,
      name: 'Entra Member User',
      description: 'Standard corporate Entra ID member users',
      ldapObjectClass: 'user',
      predicatesJson: [],
      targetEntity: 'account',
      categoryCode: 'human_user',
      defaultSensitivity: 'Standard',
      autoCreateIdentity: false,
      enabled: true,
    },
    {
      priority: 40,
      name: 'Entra Tier-0 Directory Role',
      description: 'Privileged Entra ID built-in directory roles (Global Admin, User Admin, etc.)',
      ldapObjectClass: 'directoryRole',
      predicatesJson: [],
      targetEntity: 'resource',
      categoryCode: 'directory_role',
      defaultSensitivity: 'Critical',
      autoCreateIdentity: false,
      enabled: true,
    },
    {
      priority: 50,
      name: 'Microsoft 365 License SKU',
      description: 'Subscribed Entra / M365 license plans (E5, Copilot, P2)',
      ldapObjectClass: 'subscribedSku',
      predicatesJson: [],
      targetEntity: 'resource',
      categoryCode: 'license_sku',
      defaultSensitivity: 'Standard',
      autoCreateIdentity: false,
      enabled: true,
    },
    {
      priority: 60,
      name: 'Entra Security Group',
      description: 'Security-enabled Entra ID groups governing access & Conditional Access',
      ldapObjectClass: 'group',
      predicatesJson: [{ attribute: 'securityEnabled', operator: 'equals', value: 'true' }],
      targetEntity: 'resource',
      categoryCode: 'security_group',
      defaultSensitivity: 'High',
      autoCreateIdentity: false,
      enabled: true,
    },
    {
      priority: 70,
      name: 'Microsoft 365 Group',
      description: 'Unified Microsoft 365 collaboration groups',
      ldapObjectClass: 'group',
      predicatesJson: [],
      targetEntity: 'resource',
      categoryCode: 'm365_group',
      defaultSensitivity: 'Standard',
      autoCreateIdentity: false,
      enabled: true,
    },
  ],
  mappings: [
    { mappingScope: 'account', sourceAttribute: 'id', targetField: 'externalId', direction: 'inbound', transformExpr: 'direct', priority: 10, isAnchor: true, isSensitive: false, required: true },
    { mappingScope: 'account', sourceAttribute: 'userPrincipalName', targetField: 'accountName', direction: 'bidirectional', transformExpr: 'lowercase', priority: 20, isAnchor: false, isSensitive: false, required: true },
    { mappingScope: 'account', sourceAttribute: 'userPrincipalName', targetField: 'upn', direction: 'bidirectional', transformExpr: 'lowercase', priority: 30, isAnchor: false, isSensitive: false, required: true },
    { mappingScope: 'account', sourceAttribute: 'mail', targetField: 'email', direction: 'bidirectional', transformExpr: 'lowercase', priority: 40, isAnchor: false, isSensitive: false, required: false },
    { mappingScope: 'account', sourceAttribute: 'displayName', targetField: 'displayName', direction: 'bidirectional', transformExpr: 'direct', priority: 50, isAnchor: false, isSensitive: false, required: true },
    { mappingScope: 'account', sourceAttribute: 'department', targetField: 'department', direction: 'bidirectional', transformExpr: 'direct', priority: 60, isAnchor: false, isSensitive: false, required: false },
    { mappingScope: 'account', sourceAttribute: 'jobTitle', targetField: 'title', direction: 'bidirectional', transformExpr: 'direct', priority: 70, isAnchor: false, isSensitive: false, required: false },
    { mappingScope: 'account', sourceAttribute: 'accountEnabled', targetField: 'status', direction: 'bidirectional', transformExpr: 'boolean_status', priority: 80, isAnchor: false, isSensitive: false, required: true },
    { mappingScope: 'account', sourceAttribute: 'employeeId', targetField: 'employeeNumber', direction: 'bidirectional', transformExpr: 'direct', priority: 90, isAnchor: false, isSensitive: false, required: false },
    { mappingScope: 'resource', sourceAttribute: 'id', targetField: 'externalId', direction: 'inbound', transformExpr: 'direct', priority: 10, isAnchor: true, isSensitive: false, required: true },
    { mappingScope: 'resource', sourceAttribute: 'skuId', targetField: 'externalId', direction: 'inbound', transformExpr: 'direct', priority: 15, isAnchor: true, isSensitive: false, required: false },
    { mappingScope: 'resource', sourceAttribute: 'displayName', targetField: 'name', direction: 'inbound', transformExpr: 'direct', priority: 20, isAnchor: false, isSensitive: false, required: true },
    { mappingScope: 'resource', sourceAttribute: 'skuPartNumber', targetField: 'name', direction: 'inbound', transformExpr: 'direct', priority: 25, isAnchor: false, isSensitive: false, required: false },
    { mappingScope: 'resource', sourceAttribute: 'description', targetField: 'description', direction: 'inbound', transformExpr: 'direct', priority: 30, isAnchor: false, isSensitive: false, required: false },
    { mappingScope: 'correlation', sourceAttribute: 'employeeId', targetField: 'employeeNumber', direction: 'inbound', transformExpr: 'direct', priority: 10, isAnchor: false, isSensitive: false, required: false },
    { mappingScope: 'correlation', sourceAttribute: 'mail', targetField: 'email', direction: 'inbound', transformExpr: 'lowercase', priority: 20, isAnchor: false, isSensitive: false, required: false },
    { mappingScope: 'correlation', sourceAttribute: 'userPrincipalName', targetField: 'upn', direction: 'inbound', transformExpr: 'lowercase', priority: 30, isAnchor: false, isSensitive: false, required: false },
  ],
  sampleSnapshot: {
    accounts: [
      {
        _objectType: 'user',
        id: 'ent-u-001',
        displayName: 'Marcus Sterling',
        userPrincipalName: 'msterling@corp.identra.net',
        mail: 'marcus.sterling@identra-corp.io',
        givenName: 'Marcus',
        surname: 'Sterling',
        jobTitle: 'VP Engineering',
        department: 'Engineering',
        employeeId: 'EMP-10001',
        accountEnabled: true,
        userType: 'Member',
        assignedLicenses: [{ skuId: 'ent-sku-e5' }],
      },
      {
        _objectType: 'user',
        id: 'ent-u-002',
        displayName: 'Elena Vance',
        userPrincipalName: 'evance@corp.identra.net',
        mail: 'elena.vance@identra-corp.io',
        givenName: 'Elena',
        surname: 'Vance',
        jobTitle: 'Treasury Operations Lead',
        department: 'Corporate Finance & Treasury',
        employeeId: 'EMP-10219',
        accountEnabled: true,
        userType: 'Member',
        assignedLicenses: [{ skuId: 'ent-sku-e5' }],
      },
      {
        _objectType: 'user',
        id: 'ent-u-003',
        displayName: 'Admin Cloud Tier-0',
        userPrincipalName: 'adm.cloud@corp.identra.net',
        mail: 'adm.cloud@identra-corp.io',
        jobTitle: 'Global Cloud Administrator',
        department: 'IAM Operations',
        accountEnabled: true,
        userType: 'Member',
        assignedLicenses: [{ skuId: 'ent-sku-p2' }],
      },
      {
        _objectType: 'user',
        id: 'ent-u-004',
        displayName: 'Liam External (B2B Consultant)',
        userPrincipalName: 'liam_partner.io#EXT#@identra.onmicrosoft.com',
        mail: 'liam@partner.io',
        jobTitle: 'External Cloud Auditor',
        department: 'External Partners',
        accountEnabled: true,
        userType: 'Guest',
        assignedLicenses: [],
      },
    ],
    resources: [
      {
        _objectType: 'group',
        id: 'ent-g-sec-eng',
        displayName: 'SG-Entra-Engineering-Prod',
        description: 'Conditional Access + Azure DevOps Prod Engineers',
        securityEnabled: true,
        mailEnabled: false,
        _members: [{ id: 'ent-u-001' }],
      },
      {
        _objectType: 'group',
        id: 'ent-g-sec-fin',
        displayName: 'SG-Entra-Finance-Treasury',
        description: 'Finance Treasury Cloud Apps & SharePoint Vault',
        securityEnabled: true,
        mailEnabled: false,
        _members: [{ id: 'ent-u-002' }],
      },
      {
        _objectType: 'directoryRole',
        id: 'ent-role-ga',
        displayName: 'Global Administrator',
        description: 'Entra ID Tier-0 Tenant Global Administrator Role',
        _members: [{ id: 'ent-u-003' }, { id: 'ent-u-004' }],
      },
      {
        _objectType: 'subscribedSku',
        id: 'ent-sku-e5',
        skuId: 'ent-sku-e5',
        skuPartNumber: 'SPE_E5',
        displayName: 'Microsoft 365 E5 (Enterprise)',
        description: 'Full M365 E5 Suite + Defender + Purview',
      },
      {
        _objectType: 'subscribedSku',
        id: 'ent-sku-p2',
        skuId: 'ent-sku-p2',
        skuPartNumber: 'AAD_PREMIUM_P2',
        displayName: 'Microsoft Entra ID P2 (PIM & Governance)',
        description: 'Privileged Identity Management & Identity Protection',
      },
    ],
  },
};

/* ========================================================================== */
/* 2. SCIM 2.0 Application Preset (RFC 7643 / 7644)                           */
/* ========================================================================== */

export const SCIM_2_PRESET: ApiConnectorPreset = {
  id: 'scim',
  name: 'SCIM 2.0 Application (RFC 7644)',
  subtitle:
    'Standard SCIM 2.0 connector for SaaS apps (Slack, GitHub, Salesforce, Atlassian, Snowflake, Okta, AWS IAM Identity Center) with /Users, /Groups & PatchOp provisioning.',
  connectorType: 'scim',
  defaultCategory: 'SaaS',
  requiredSecrets: [
    {
      key: 'bearer_token',
      label: 'SCIM 2.0 Bearer Token',
      placeholder: 'Enter SCIM API bearer token...',
    },
  ],
  config: {
    presetId: 'scim',
    baseUrl: 'https://api.example-saas.com/scim/v2',
    allowPrivateNetwork: false,
    auth: {
      type: 'bearer',
      extraHeaders: { 'Content-Type': 'application/scim+json' },
    },
    testEndpointPath: '/Users?startIndex=1&count=1',
    importEndpoints: {
      accounts: {
        enabled: true,
        path: '/Users',
        itemsPath: 'Resources',
        pagination: 'scim',
        pageSize: 100,
        maxPages: 50,
        sourceObjectType: 'user',
      },
      resources: {
        enabled: true,
        path: '/Groups',
        itemsPath: 'Resources',
        pagination: 'scim',
        pageSize: 100,
        maxPages: 50,
        sourceObjectType: 'group',
      },
    },
    assignmentDiscovery: {
      accountResourceIdsPath: 'groups[*].value',
      resourceMemberIdsPath: 'members[*].value',
    },
    provisioning: {
      operations: {
        'Create Account': {
          enabled: true,
          method: 'POST',
          pathTemplate: '/Users',
          headers: { 'Content-Type': 'application/scim+json' },
          responseExternalIdPath: 'id',
          description: 'Create RFC 7643 SCIM 2.0 User via POST /Users',
          bodyTemplate: {
            schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
            userName: '{{identity.email}}',
            externalId: '{{identity.employeeNumber}}',
            displayName: '{{identity.displayName}}',
            name: {
              givenName: '{{identity.firstName}}',
              familyName: '{{identity.lastName}}',
            },
            emails: [{ value: '{{identity.email}}', type: 'work', primary: true }],
            title: '{{identity.title}}',
            active: true,
          },
        },
        'Update Account': {
          enabled: true,
          method: 'PATCH',
          pathTemplate: '/Users/{{account.externalId}}',
          headers: { 'Content-Type': 'application/scim+json' },
          description: 'Update SCIM User attributes using RFC 7644 PatchOp',
          bodyTemplate: {
            schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
            Operations: [
              { op: 'replace', path: 'displayName', value: '{{identity.displayName}}' },
              { op: 'replace', path: 'title', value: '{{identity.title}}' },
            ],
          },
        },
        'Disable Account': {
          enabled: true,
          method: 'PATCH',
          pathTemplate: '/Users/{{account.externalId}}',
          headers: { 'Content-Type': 'application/scim+json' },
          description: 'Deactivate SCIM User (active: false)',
          bodyTemplate: {
            schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
            Operations: [{ op: 'replace', path: 'active', value: false }],
          },
        },
        'Enable Account': {
          enabled: true,
          method: 'PATCH',
          pathTemplate: '/Users/{{account.externalId}}',
          headers: { 'Content-Type': 'application/scim+json' },
          description: 'Reactivate SCIM User (active: true)',
          bodyTemplate: {
            schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
            Operations: [{ op: 'replace', path: 'active', value: true }],
          },
        },
        'Delete Account': {
          enabled: true,
          method: 'DELETE',
          pathTemplate: '/Users/{{account.externalId}}',
          description: 'Delete SCIM User via DELETE /Users/{id}',
          bodyTemplate: null,
        },
        'Grant Entitlement': {
          enabled: true,
          method: 'PATCH',
          pathTemplate: '/Groups/{{resource.externalId}}',
          headers: { 'Content-Type': 'application/scim+json' },
          description: 'Add member to SCIM Group via RFC 7644 PatchOp',
          bodyTemplate: {
            schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
            Operations: [
              {
                op: 'add',
                path: 'members',
                value: [{ value: '{{account.externalId}}' }],
              },
            ],
          },
        },
        'Revoke Entitlement': {
          enabled: true,
          method: 'PATCH',
          pathTemplate: '/Groups/{{resource.externalId}}',
          headers: { 'Content-Type': 'application/scim+json' },
          description: 'Remove member from SCIM Group via RFC 7644 PatchOp filter',
          bodyTemplate: {
            schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
            Operations: [
              {
                op: 'remove',
                path: 'members[value eq "{{account.externalId}}"]',
              },
            ],
          },
        },
      },
    },
  },
  categories: [
    {
      priority: 10,
      name: 'SCIM Admin / Privileged User',
      description: 'Users flagged with Admin userType or privileged title',
      ldapObjectClass: 'user',
      predicatesJson: [{ attribute: 'userType', operator: 'contains', value: 'admin' }],
      targetEntity: 'account',
      categoryCode: 'privileged_admin',
      defaultSensitivity: 'Critical',
      autoCreateIdentity: false,
      enabled: true,
    },
    {
      priority: 20,
      name: 'SCIM Bot / Service User',
      description: 'Automated SCIM service users',
      ldapObjectClass: 'user',
      predicatesJson: [{ attribute: 'userName', operator: 'starts_with', value: 'svc' }],
      targetEntity: 'account',
      categoryCode: 'service_account',
      defaultSensitivity: 'High',
      autoCreateIdentity: true,
      enabled: true,
    },
    {
      priority: 30,
      name: 'SCIM Standard User',
      description: 'All remaining SCIM /Users accounts',
      ldapObjectClass: 'user',
      predicatesJson: [],
      targetEntity: 'account',
      categoryCode: 'human_user',
      defaultSensitivity: 'Standard',
      autoCreateIdentity: false,
      enabled: true,
    },
    {
      priority: 40,
      name: 'SCIM Group / Role',
      description: 'SCIM /Groups entitlements',
      ldapObjectClass: 'group',
      predicatesJson: [],
      targetEntity: 'resource',
      categoryCode: 'scim_group',
      defaultSensitivity: 'Standard',
      autoCreateIdentity: false,
      enabled: true,
    },
  ],
  mappings: [
    { mappingScope: 'account', sourceAttribute: 'id', targetField: 'externalId', direction: 'inbound', transformExpr: 'direct', priority: 10, isAnchor: true, isSensitive: false, required: true },
    { mappingScope: 'account', sourceAttribute: 'userName', targetField: 'accountName', direction: 'bidirectional', transformExpr: 'lowercase', priority: 20, isAnchor: false, isSensitive: false, required: true },
    { mappingScope: 'account', sourceAttribute: 'emails[primary==true].value', targetField: 'email', direction: 'bidirectional', transformExpr: 'lowercase', priority: 30, isAnchor: false, isSensitive: false, required: false },
    { mappingScope: 'account', sourceAttribute: 'displayName', targetField: 'displayName', direction: 'bidirectional', transformExpr: 'direct', priority: 40, isAnchor: false, isSensitive: false, required: true },
    { mappingScope: 'account', sourceAttribute: 'title', targetField: 'title', direction: 'bidirectional', transformExpr: 'direct', priority: 50, isAnchor: false, isSensitive: false, required: false },
    { mappingScope: 'account', sourceAttribute: 'active', targetField: 'status', direction: 'bidirectional', transformExpr: 'boolean_status', priority: 60, isAnchor: false, isSensitive: false, required: true },
    { mappingScope: 'account', sourceAttribute: 'externalId', targetField: 'employeeNumber', direction: 'bidirectional', transformExpr: 'direct', priority: 70, isAnchor: false, isSensitive: false, required: false },
    { mappingScope: 'resource', sourceAttribute: 'id', targetField: 'externalId', direction: 'inbound', transformExpr: 'direct', priority: 10, isAnchor: true, isSensitive: false, required: true },
    { mappingScope: 'resource', sourceAttribute: 'displayName', targetField: 'name', direction: 'inbound', transformExpr: 'direct', priority: 20, isAnchor: false, isSensitive: false, required: true },
    { mappingScope: 'correlation', sourceAttribute: 'externalId', targetField: 'employeeNumber', direction: 'inbound', transformExpr: 'direct', priority: 10, isAnchor: false, isSensitive: false, required: false },
    { mappingScope: 'correlation', sourceAttribute: 'emails[primary==true].value', targetField: 'email', direction: 'inbound', transformExpr: 'lowercase', priority: 20, isAnchor: false, isSensitive: false, required: false },
    { mappingScope: 'correlation', sourceAttribute: 'userName', targetField: 'email', direction: 'inbound', transformExpr: 'lowercase', priority: 30, isAnchor: false, isSensitive: false, required: false },
  ],
  sampleSnapshot: {
    accounts: [
      {
        _objectType: 'user',
        id: 'scim-u-101',
        externalId: 'EMP-10001',
        userName: 'marcus.sterling@identra-corp.io',
        displayName: 'Marcus Sterling',
        title: 'VP Engineering',
        userType: 'Admin',
        active: true,
        emails: [{ value: 'marcus.sterling@identra-corp.io', primary: true }],
      },
      {
        _objectType: 'user',
        id: 'scim-u-102',
        externalId: 'EMP-10219',
        userName: 'elena.vance@identra-corp.io',
        displayName: 'Elena Vance',
        title: 'Treasury Operations Lead',
        userType: 'Employee',
        active: true,
        emails: [{ value: 'elena.vance@identra-corp.io', primary: true }],
      },
      {
        _objectType: 'user',
        id: 'scim-u-103',
        userName: 'orphan.contractor@vendor.io',
        displayName: 'Legacy Vendor Account',
        userType: 'Contractor',
        active: true,
        emails: [{ value: 'orphan.contractor@vendor.io', primary: true }],
      },
    ],
    resources: [
      {
        _objectType: 'group',
        id: 'scim-g-admins',
        displayName: 'Workspace Admins',
        members: [{ value: 'scim-u-101' }, { value: 'scim-u-103' }],
      },
      {
        _objectType: 'group',
        id: 'scim-g-finance',
        displayName: 'Finance Analysts',
        members: [{ value: 'scim-u-102' }],
      },
    ],
  },
};

/* ========================================================================== */
/* 3. Custom REST API Preset (Any SaaS / ERP / HRIS / Internal REST API)      */
/* ========================================================================== */

export const CUSTOM_REST_PRESET: ApiConnectorPreset = {
  id: 'rest-api',
  name: 'Custom REST API Integration',
  subtitle:
    'Fully declarative JSON/REST connector with configurable auth (OAuth2, Bearer, API Key, Basic), JSONPath extraction, pagination, optional HRIS Authoritative mode, and custom HTTP provisioning templates.',
  connectorType: 'rest-api',
  defaultCategory: 'SaaS',
  requiredSecrets: [
    {
      key: 'api_key',
      label: 'API Key / Secret',
      placeholder: 'Enter REST API key or secret...',
    },
  ],
  config: {
    presetId: 'rest-api',
    baseUrl: 'https://api.custom-app.example.com/v1',
    allowPrivateNetwork: false,
    auth: {
      type: 'api_key_header',
      headerName: 'X-API-Key',
      headerPrefix: '',
    },
    testEndpointPath: '/users?limit=1',
    importEndpoints: {
      accounts: {
        enabled: true,
        path: '/users',
        itemsPath: 'data',
        pagination: 'page_offset',
        pageSize: 100,
        maxPages: 50,
        pageQueryParam: 'page',
        limitQueryParam: 'limit',
        sourceObjectType: 'user',
      },
      resources: {
        enabled: true,
        path: '/roles',
        itemsPath: 'data',
        pagination: 'page_offset',
        pageSize: 100,
        maxPages: 50,
        pageQueryParam: 'page',
        limitQueryParam: 'limit',
        sourceObjectType: 'role',
      },
    },
    assignmentDiscovery: {
      accountResourceIdsPath: 'roles[*].id',
      resourceMemberIdsPath: 'members[*].id',
    },
    provisioning: {
      operations: {
        'Create Account': {
          enabled: true,
          method: 'POST',
          pathTemplate: '/users',
          responseExternalIdPath: 'id',
          description: 'Create account in custom REST API via POST /users',
          bodyTemplate: {
            email: '{{identity.email}}',
            name: '{{identity.displayName}}',
            department: '{{identity.department}}',
            employee_id: '{{identity.employeeNumber}}',
            active: true,
          },
        },
        'Update Account': {
          enabled: true,
          method: 'PATCH',
          pathTemplate: '/users/{{account.externalId}}',
          description: 'Update user profile via PATCH /users/{id}',
          bodyTemplate: {
            name: '{{identity.displayName}}',
            department: '{{identity.department}}',
            title: '{{identity.title}}',
          },
        },
        'Disable Account': {
          enabled: true,
          method: 'PATCH',
          pathTemplate: '/users/{{account.externalId}}',
          description: 'Suspend account via PATCH /users/{id}',
          bodyTemplate: { active: false, status: 'suspended' },
        },
        'Enable Account': {
          enabled: true,
          method: 'PATCH',
          pathTemplate: '/users/{{account.externalId}}',
          description: 'Re-activate account via PATCH /users/{id}',
          bodyTemplate: { active: true, status: 'active' },
        },
        'Delete Account': {
          enabled: true,
          method: 'DELETE',
          pathTemplate: '/users/{{account.externalId}}',
          description: 'Delete account via DELETE /users/{id}',
          bodyTemplate: null,
        },
        'Grant Entitlement': {
          enabled: true,
          method: 'POST',
          pathTemplate: '/users/{{account.externalId}}/roles',
          description: 'Assign role/entitlement via POST /users/{id}/roles',
          bodyTemplate: { roleId: '{{resource.externalId}}' },
        },
        'Revoke Entitlement': {
          enabled: true,
          method: 'DELETE',
          pathTemplate: '/users/{{account.externalId}}/roles/{{resource.externalId}}',
          description: 'Remove role/entitlement via DELETE /users/{id}/roles/{roleId}',
          bodyTemplate: null,
        },
      },
    },
  },
  categories: [
    {
      priority: 10,
      name: 'Privileged API User',
      description: 'Accounts with admin/superuser role flag',
      ldapObjectClass: 'user',
      predicatesJson: [{ attribute: 'isAdmin', operator: 'equals', value: 'true' }],
      targetEntity: 'account',
      categoryCode: 'privileged_admin',
      defaultSensitivity: 'Critical',
      autoCreateIdentity: false,
      enabled: true,
    },
    {
      priority: 20,
      name: 'Standard REST User',
      description: 'Standard REST application accounts',
      ldapObjectClass: 'user',
      predicatesJson: [],
      targetEntity: 'account',
      categoryCode: 'human_user',
      defaultSensitivity: 'Standard',
      autoCreateIdentity: false,
      enabled: true,
    },
    {
      priority: 30,
      name: 'Application Role / Entitlement',
      description: 'REST API roles, permissions, or workspaces',
      ldapObjectClass: 'role',
      predicatesJson: [],
      targetEntity: 'resource',
      categoryCode: 'app_role',
      defaultSensitivity: 'Standard',
      autoCreateIdentity: false,
      enabled: true,
    },
  ],
  mappings: [
    { mappingScope: 'account', sourceAttribute: 'id', targetField: 'externalId', direction: 'inbound', transformExpr: 'direct', priority: 10, isAnchor: true, isSensitive: false, required: true },
    { mappingScope: 'account', sourceAttribute: 'email', targetField: 'accountName', direction: 'bidirectional', transformExpr: 'lowercase', priority: 20, isAnchor: false, isSensitive: false, required: true },
    { mappingScope: 'account', sourceAttribute: 'email', targetField: 'email', direction: 'bidirectional', transformExpr: 'lowercase', priority: 30, isAnchor: false, isSensitive: false, required: false },
    { mappingScope: 'account', sourceAttribute: 'name', targetField: 'displayName', direction: 'bidirectional', transformExpr: 'direct', priority: 40, isAnchor: false, isSensitive: false, required: true },
    { mappingScope: 'account', sourceAttribute: 'active', targetField: 'status', direction: 'bidirectional', transformExpr: 'boolean_status', priority: 50, isAnchor: false, isSensitive: false, required: true },
    { mappingScope: 'account', sourceAttribute: 'employee_id', targetField: 'employeeNumber', direction: 'bidirectional', transformExpr: 'direct', priority: 60, isAnchor: false, isSensitive: false, required: false },
    { mappingScope: 'resource', sourceAttribute: 'id', targetField: 'externalId', direction: 'inbound', transformExpr: 'direct', priority: 10, isAnchor: true, isSensitive: false, required: true },
    { mappingScope: 'resource', sourceAttribute: 'name', targetField: 'name', direction: 'inbound', transformExpr: 'direct', priority: 20, isAnchor: false, isSensitive: false, required: true },
    { mappingScope: 'resource', sourceAttribute: 'description', targetField: 'description', direction: 'inbound', transformExpr: 'direct', priority: 30, isAnchor: false, isSensitive: false, required: false },
    { mappingScope: 'correlation', sourceAttribute: 'employee_id', targetField: 'employeeNumber', direction: 'inbound', transformExpr: 'direct', priority: 10, isAnchor: false, isSensitive: false, required: false },
    { mappingScope: 'correlation', sourceAttribute: 'email', targetField: 'email', direction: 'inbound', transformExpr: 'lowercase', priority: 20, isAnchor: false, isSensitive: false, required: false },
  ],
  sampleSnapshot: {
    accounts: [
      {
        _objectType: 'user',
        id: 'rest-u-501',
        employee_id: 'EMP-10219',
        email: 'elena.vance@identra-corp.io',
        name: 'Elena Vance',
        department: 'Corporate Finance & Treasury',
        active: true,
        isAdmin: false,
        roles: [{ id: 'rest-r-ap-approver' }],
      },
      {
        _objectType: 'user',
        id: 'rest-u-502',
        employee_id: 'EMP-10001',
        email: 'marcus.sterling@identra-corp.io',
        name: 'Marcus Sterling',
        department: 'Engineering',
        active: true,
        isAdmin: true,
        roles: [{ id: 'rest-r-sysadmin' }],
      },
    ],
    resources: [
      {
        _objectType: 'role',
        id: 'rest-r-ap-approver',
        name: 'Treasury Payment Approver',
        description: 'Approve outbound wire releases over $50k',
      },
      {
        _objectType: 'role',
        id: 'rest-r-sysadmin',
        name: 'Platform Super Admin',
        description: 'Full administrative control over REST API platform',
      },
    ],
  },
};

export const API_CONNECTOR_PRESETS: Record<'entra-id' | 'scim' | 'rest-api', ApiConnectorPreset> = {
  'entra-id': ENTRA_ID_PRESET,
  scim: SCIM_2_PRESET,
  'rest-api': CUSTOM_REST_PRESET,
};

export function getPresetForConnectorType(
  connectorType: string
): ApiConnectorPreset {
  if (connectorType === 'entra-id') return ENTRA_ID_PRESET;
  if (connectorType === 'scim') return SCIM_2_PRESET;
  return CUSTOM_REST_PRESET;
}

/**
 * Merges a partial `system.configJson` safely over the connector preset defaults so
 * legacy/minimal system rows immediately get complete endpoint & provisioning templates.
 */
export function resolveApiConnectorConfig(
  connectorType: string,
  configJson: Record<string, unknown> | null | undefined
): ApiConnectorConfig {
  const preset = getPresetForConnectorType(connectorType);
  const raw = (configJson ?? {}) as Partial<ApiConnectorConfig> & Record<string, unknown>;

  const baseUrl =
    (typeof raw.baseUrl === 'string' && raw.baseUrl.trim()) ||
    (typeof raw.graphBaseUrl === 'string' && raw.graphBaseUrl.trim()) ||
    preset.config.baseUrl;

  const auth: ApiAuthConfig = {
    ...preset.config.auth,
    ...(raw.auth ?? {}),
  };

  const importEndpoints = {
    accounts: {
      ...preset.config.importEndpoints.accounts,
      ...(raw.importEndpoints?.accounts ?? {}),
    },
    resources: {
      ...preset.config.importEndpoints.resources,
      ...(raw.importEndpoints?.resources ?? {}),
    },
    extraResources: raw.importEndpoints?.extraResources ?? preset.config.importEndpoints.extraResources,
    assignments: raw.importEndpoints?.assignments ?? preset.config.importEndpoints.assignments,
  };

  const assignmentDiscovery = {
    ...preset.config.assignmentDiscovery,
    ...(raw.assignmentDiscovery ?? {}),
  };

  const ops = { ...preset.config.provisioning.operations };
  if (raw.provisioning?.operations) {
    for (const [k, v] of Object.entries(raw.provisioning.operations)) {
      if (v && k in ops) {
        ops[k as ApiProvisioningOperation] = {
          ...ops[k as ApiProvisioningOperation],
          ...v,
        };
      }
    }
  }

  return {
    presetId: preset.id,
    baseUrl,
    allowPrivateNetwork: Boolean(raw.allowPrivateNetwork),
    auth,
    testEndpointPath:
      typeof raw.testEndpointPath === 'string' && raw.testEndpointPath.trim()
        ? raw.testEndpointPath
        : preset.config.testEndpointPath,
    importEndpoints,
    assignmentDiscovery,
    provisioning: { operations: ops },
  };
}
