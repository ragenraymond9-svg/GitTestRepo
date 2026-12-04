import { ApiError } from '../utils/ApiError.js';
import * as memberModel from '../models/member.model.js';

export function toPublicMember(member) {
  if (!member) return null;
  return {
    id: member.id,
    username: member.username,
    displayName: member.display_name,
    bio: member.bio,
    avatarUrl: member.avatar_url,
    role: member.role,
    createdAt: member.created_at
  };
}

export async function listMembers({ page, limit, offset, search } = {}) {
  const members = await memberModel.listMembers({ limit, offset, search });
  const total = await memberModel.countMembers(search);
  return { members: members.map(toPublicMember), total };
}

export async function getPublicById(id) {
  const member = await memberModel.findMemberById(id);
  if (!member || member.status !== 'active') {
    throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Member not found');
  }
  return toPublicMember(member);
}

export async function getPublicByUsername(username) {
  const member = await memberModel.findMemberByUsername(username);
  if (!member || member.status !== 'active') {
    throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Member not found');
  }
  return toPublicMember(member);
}

export async function getPrivateById(id) {
  const member = await memberModel.findMemberById(id);
  if (!member) {
    throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Member not found');
  }
  return {
    id: member.id,
    email: member.email,
    username: member.username,
    displayName: member.display_name,
    bio: member.bio,
    avatarUrl: member.avatar_url,
    role: member.role,
    status: member.status,
    settings: member.settings,
    createdAt: member.created_at,
    updatedAt: member.updated_at
  };
}

export async function updateProfile(memberId, data) {
  const fields = {};
  const allowed = ['displayName', 'bio', 'avatarUrl', 'settings', 'email', 'username'];

  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields[key] = data[key];
    }
  }

  const member = await memberModel.updateMember(memberId, fields);
  if (!member) {
    throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Member not found');
  }
  return getPrivateById(memberId);
}

export async function deactivateAccount(memberId) {
  const updated = await memberModel.setMemberStatus(memberId, 'deactivated');
  if (!updated) {
    throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Member not found');
  }
}

export async function deleteAccount(memberId) {
  const deleted = await memberModel.deleteMember(memberId);
  if (!deleted) {
    throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Member not found');
  }
}
