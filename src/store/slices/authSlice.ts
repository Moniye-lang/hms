/**
 * Auth & Role Management Slice
 */

import type { StateCreator } from 'zustand';
import type { HotelState, DemoRole, UserProfile } from '../types';
import { initialStaffMembers } from '../seedData';

export interface AuthSlice {
  currentRole: DemoRole;
  currentUser: UserProfile;
  setRole: (role: DemoRole) => void;
}

const defaultStaff = initialStaffMembers[0]; // Admin by default or receptionist

export const createAuthSlice: StateCreator<HotelState, [], [], AuthSlice> = (set, get) => ({
  currentRole: 'owner_admin',
  currentUser: {
    id: defaultStaff.id,
    name: defaultStaff.name,
    email: defaultStaff.email,
    role: defaultStaff.role,
    department: defaultStaff.department,
  },
  setRole: (role: DemoRole) => {
    const matchingStaff = initialStaffMembers.find((s) => s.role === role);
    const newProfile: UserProfile = matchingStaff
      ? {
          id: matchingStaff.id,
          name: matchingStaff.name,
          email: matchingStaff.email,
          role: matchingStaff.role,
          department: matchingStaff.department,
        }
      : {
          id: `usr-${role}`,
          name: `Demo ${role.toUpperCase()}`,
          email: `${role}@grandparamount.com`,
          role: role,
          department: role === 'guest' ? 'guest' : 'management',
        };

    set({
      currentRole: role,
      currentUser: newProfile,
    });

    get().recordAudit({
      userId: newProfile.id,
      userName: newProfile.name,
      role: role,
      action: 'ROLE_SWITCHED',
      department: newProfile.department,
      details: `Active session switched role to ${role}`,
    });
  },
});
