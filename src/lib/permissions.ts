export type Role = 'admin' | 'supervisor' | 'editor' | 'viewer' | 'user' | 'manager' | 'company';

export interface SectionPermissions {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
}

export interface Permissions {
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canManageUsers: boolean;
  sections?: {
    [key: string]: SectionPermissions;
  };
  allowedBranches?: string[]; // IDs of branches the user can access
}

export const SECTIONS_LIST = [
  'dashboard', 'samples', 'companies', 'branches', 'projects', 'supervisors', 
  'departments', 'tests', 'workers', 'accounting', 'results', 
  'users', 'reports', 'activity', 'system_settings', 'chat'
];

export const getDefaultSectionPermissions = (role: Role | string | undefined): { [key: string]: SectionPermissions } => {
  const r = role as Role;
  const defaults: { [key: string]: SectionPermissions } = {};

  SECTIONS_LIST.forEach(s => {
    if (s === 'chat') {
      const isPowerRole = ['admin', 'supervisor', 'editor'].includes(r || '');
      defaults[s] = { 
        view: true, 
        create: true, 
        edit: true, 
        delete: isPowerRole 
      };
      return;
    }

    switch (r) {
      case 'admin':
        defaults[s] = { view: true, create: true, edit: true, delete: true };
        break;
      case 'supervisor':
        // Supervisors have specific access to samples and reports
        const isSampleOrReport = ['samples', 'reports', 'dashboard'].includes(s);
        const isEditSection = ['samples', 'reports'].includes(s);
        defaults[s] = { 
          view: isSampleOrReport, 
          create: isEditSection, 
          edit: isEditSection, 
          delete: false 
        };
        break;
      case 'editor':
        // Editors can view everything, but only edit operational sections
        const isOperational = !['users', 'system_settings', 'activity'].includes(s);
        defaults[s] = { 
          view: true, 
          create: isOperational, 
          edit: isOperational, 
          delete: false 
        };
        break;
      case 'viewer':
        defaults[s] = { view: true, create: false, edit: false, delete: false };
        break;
      case 'user':
      case 'manager':
      default:
        // Basic users can see dashboard, samples, and accounting by default
        const canView = ['dashboard', 'samples', 'accounting', 'reports'].includes(s);
        defaults[s] = { view: canView, create: false, edit: false, delete: false };
        break;
    }
  });

  return defaults;
};

export const getPermissions = (role: Role | string | undefined, sectionId?: string, customPermissions?: any, allowedBranches?: string[]): Permissions => {
  const r = role as Role;
  
  if (r === 'admin') {
    return {
      canView: true,
      canCreate: true,
      canEdit: true,
      canDelete: true,
      canManageUsers: true,
      sections: getDefaultSectionPermissions('admin'),
      allowedBranches: allowedBranches
    };
  }
  
  let basePermissions: Permissions;

  switch (r) {
    case 'supervisor':
      basePermissions = {
        canView: true,
        canCreate: true,
        canEdit: true,
        canDelete: false,
        canManageUsers: false,
        allowedBranches: allowedBranches
      };
      break;
    case 'editor':
      basePermissions = {
        canView: true,
        canCreate: true,
        canEdit: true,
        canDelete: false,
        canManageUsers: false,
        allowedBranches: allowedBranches
      };
      break;
    case 'viewer':
    case 'user':
    case 'manager':
    default:
      basePermissions = {
        canView: true,
        canCreate: false,
        canEdit: false,
        canDelete: false,
        canManageUsers: false,
        allowedBranches: allowedBranches
      };
      break;
  }

  // Resolve custom permission block with robust fallback for sub-sections/dynamic departments
  let sectionPerms = null;
  if (customPermissions && sectionId) {
    if (customPermissions[sectionId]) {
      sectionPerms = customPermissions[sectionId];
    } else if (sectionId.startsWith('section-') && customPermissions['samples']) {
      // Fallback to general 'samples' custom permission for custom dynamic departments
      sectionPerms = customPermissions['samples'];
    }
  }

  if (sectionPerms) {
    return {
      ...basePermissions,
      canView: sectionPerms.view ?? basePermissions.canView,
      canCreate: sectionPerms.create ?? basePermissions.canCreate,
      canEdit: sectionPerms.edit ?? basePermissions.canEdit,
      canDelete: sectionPerms.delete ?? basePermissions.canDelete,
      sections: customPermissions,
      allowedBranches: allowedBranches
    };
  }

  // Default section permissions based on role if no custom ones provided, or fallback for dynamic departments
  const sectionsDefaults = customPermissions || getDefaultSectionPermissions(r);
  let defaultSectionPerms = sectionsDefaults[sectionId || ''];
  if (!defaultSectionPerms && sectionId?.startsWith('section-')) {
    defaultSectionPerms = sectionsDefaults['samples'] || { view: true, create: false, edit: false, delete: false };
  }

  if (defaultSectionPerms) {
    return {
      ...basePermissions,
      canView: defaultSectionPerms.view,
      canCreate: defaultSectionPerms.create,
      canEdit: defaultSectionPerms.edit,
      canDelete: defaultSectionPerms.delete,
      sections: sectionsDefaults,
      allowedBranches: allowedBranches
    };
  }

  return {
    ...basePermissions,
    sections: sectionsDefaults,
    allowedBranches: allowedBranches
  };
};
