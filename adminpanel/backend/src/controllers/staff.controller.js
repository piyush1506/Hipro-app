const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../prisma');

const getJwtSecret = () => process.env.JWT_SECRET || 'your_super_secret_jwt_key_here';

const normalizePhone10 = (val) => {
  const digits = String(val || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : '';
};

const verifyStaffPassword = async (plainPassword, storedPassword) => {
  if (!storedPassword) return false;
  if (storedPassword.startsWith('$2a$') || storedPassword.startsWith('$2b$')) {
    return bcrypt.compare(plainPassword, storedPassword);
  }
  return storedPassword === plainPassword;
};

const buildPhoneOrConditions = (rawContact, phone10, includeEmail = true) => {
  const conditions = [];
  if (phone10) {
    const spaced5 = `${phone10.slice(0, 5)} ${phone10.slice(5)}`;
    conditions.push(
      { phone: phone10 },
      { phone: `+91${phone10}` },
      { phone: `+91 ${spaced5}` },
      { phone: spaced5 },
      { phone: { endsWith: phone10 } },
      { phone: { endsWith: spaced5 } }
    );
  }
  if (includeEmail && rawContact && (rawContact.includes('@') || !phone10)) {
    conditions.push({ email: { equals: rawContact.toLowerCase(), mode: 'insensitive' } });
  }
  return conditions;
};

/**
 * Unified Staff Login
 * Authenticates any staff member (Super Admin, Telecaller, Civil Engineer, Purchase Person, or Custom Role)
 * Returns JWT with role and granular permissions attached.
 */
async function loginStaff(req, res) {
  try {
    const { phone, mobile, phoneNumber, email, identifier, password } = req.body || {};
    const rawContact = String(phone || mobile || phoneNumber || email || identifier || '').trim();
    const rawPassword = String(password || '');
    if (!rawContact || !rawPassword) {
      return res.status(400).json({
        success: false,
        message: 'Mobile number (or email) and password are required'
      });
    }

    const phone10 = normalizePhone10(rawContact);

    // 1. Look up all matching StaffMember records (normalized + formatted phone or email)
    const orConditions = buildPhoneOrConditions(rawContact, phone10, true);
    let matches = orConditions.length
      ? await prisma.staffMember.findMany({
          where: { OR: orConditions },
          include: { role: true }
        })
      : [];

    // Fallback: match regardless of arbitrary spaces/dashes/prefixes in stored phone numbers
    if (matches.length === 0 && phone10) {
      const candidates = await prisma.staffMember.findMany({
        where: { phone: { not: null } },
        include: { role: true }
      });
      matches = candidates.filter((s) => normalizePhone10(s.phone) === phone10);
    }

    let staff = null;
    if (matches.length > 0) {
      for (const candidate of matches) {
        if (await verifyStaffPassword(rawPassword, candidate.password)) {
          staff = candidate;
          break;
        }
      }
      if (!staff) {
        staff = matches[0];
      }
    }

    // 2. Fallback check: If not in StaffMember yet, check legacy Admin table
    if (!staff) {
      const adminOr = buildPhoneOrConditions(rawContact, phone10, true);
      let legacyAdmin = adminOr.length
        ? await prisma.admin.findFirst({ where: { OR: adminOr } })
        : null;
      if (!legacyAdmin && phone10) {
        const admins = await prisma.admin.findMany({ where: { phone: { not: null } } });
        legacyAdmin = admins.find((a) => normalizePhone10(a.phone) === phone10) || null;
      }

      if (legacyAdmin) {
        const superAdminRole = await prisma.role.findUnique({
          where: { name: 'SUPER_ADMIN' }
        });

        if (superAdminRole) {
          staff = await prisma.staffMember.create({
            data: {
              name: legacyAdmin.name || 'Super Administrator',
              email: legacyAdmin.email || `${phone10 || Date.now()}@hipro.in`,
              phone: normalizePhone10(legacyAdmin.phone) || legacyAdmin.phone || phone10 || null,
              password: legacyAdmin.password,
              roleId: superAdminRole.id,
              isActive: legacyAdmin.isActive !== false
            },
            include: { role: true }
          });
        }
      }
    }

    if (!staff) {
      return res.status(401).json({
        success: false,
        message: 'Invalid mobile number or password'
      });
    }

    if (!staff.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account is deactivated. Please contact the Super Administrator.'
      });
    }

    if (!staff.role || staff.role.isActive === false) {
      return res.status(403).json({
        success: false,
        message: 'Your assigned role is inactive. Please contact the Super Administrator.'
      });
    }

    // 3. Verify password
    const passwordMatches = await verifyStaffPassword(rawPassword, staff.password);
    if (passwordMatches && !(staff.password.startsWith('$2a$') || staff.password.startsWith('$2b$'))) {
      const hashed = await bcrypt.hash(rawPassword, 10);
      await prisma.staffMember.update({
        where: { id: staff.id },
        data: { password: hashed }
      });
    }

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: 'Invalid mobile number or password'
      });
    }

    // 4. Update last login
    await prisma.staffMember.update({
      where: { id: staff.id },
      data: { lastLoginAt: new Date() }
    });

    // 5. Generate token with role and permissions
    const permissions = Array.isArray(staff.role?.permissions) ? staff.role.permissions : [];
    const token = jwt.sign(
      {
        id: staff.id,
        staffId: staff.id,
        email: staff.email,
        name: staff.name,
        role: staff.role.name,
        roleName: staff.role.displayName,
        permissions
      },
      getJwtSecret(),
      { expiresIn: '7d' }
    );

    return res.status(200).json({
      success: true,
      message: `Welcome back, ${staff.name}!`,
      token,
      staff: {
        id: staff.id,
        name: staff.name,
        email: staff.email,
        phone: staff.phone,
        role: {
          id: staff.role.id,
          name: staff.role.name,
          displayName: staff.role.displayName,
          permissions,
          isSystem: staff.role.isSystem,
          isActive: staff.role.isActive
        },
        roleName: staff.role.name,
        roleDisplayName: staff.role.displayName,
        permissions,
        lastLoginAt: staff.lastLoginAt
      }
    });
  } catch (error) {
    console.error('Staff login error:', error);
    return res.status(500).json({
      success: false,
      message: 'Authentication failed',
      error: error.message
    });
  }
}

/**
 * Get current authenticated staff member profile
 */
async function getStaffProfile(req, res) {
  try {
    const staff = await prisma.staffMember.findUnique({
      where: { id: req.user.staffId || req.user.id },
      include: { role: true },
      omit: { password: true }
    });

    if (!staff) {
      return res.status(404).json({
        success: false,
        message: 'Staff member not found'
      });
    }

    if (!staff.isActive) {
      return res.status(403).json({
        success: false,
        message: 'This staff account is deactivated'
      });
    }

    if (!staff.role || staff.role.isActive === false) {
      return res.status(403).json({
        success: false,
        message: 'This staff account has an inactive role'
      });
    }

    const permissions = Array.isArray(staff.role.permissions) ? staff.role.permissions : [];

    return res.status(200).json({
      success: true,
      staff: {
        id: staff.id,
        name: staff.name,
        email: staff.email,
        phone: staff.phone,
        role: {
          id: staff.role.id,
          name: staff.role.name,
          displayName: staff.role.displayName,
          description: staff.role.description,
          permissions,
          isSystem: staff.role.isSystem,
          isActive: staff.role.isActive
        },
        roleName: staff.role.name,
        roleDisplayName: staff.role.displayName,
        permissions,
        isActive: staff.isActive,
        createdAt: staff.createdAt,
        lastLoginAt: staff.lastLoginAt
      }
    });
  } catch (error) {
    console.error('Staff profile error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch staff profile',
      error: error.message
    });
  }
}

/**
 * List all staff members (Admin only)
 */
async function listStaff(req, res) {
  try {
    const staffMembers = await prisma.staffMember.findMany({
      include: {
        role: {
          select: {
            id: true,
            name: true,
            displayName: true,
            isSystem: true
          }
        }
      },
      omit: { password: true },
      orderBy: { createdAt: 'desc' }
    });

    return res.status(200).json({
      success: true,
      count: staffMembers.length,
      staff: staffMembers
    });
  } catch (error) {
    console.error('List staff error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to list staff members',
      error: error.message
    });
  }
}

/**
 * Create a new staff member (Admin only)
 */
async function createStaff(req, res) {
  try {
    const { name, email, phone, password, roleId } = req.body;

    const rawPhone = String(phone || '').trim();
    const digits = rawPhone.replace(/\D/g, '');
    const phone10 = digits.length >= 10 ? digits.slice(-10) : '';

    if (!name || !rawPhone || !password || !roleId) {
      return res.status(400).json({
        success: false,
        message: 'Name, mobile number, password, and role are required'
      });
    }

    if (!phone10) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid 10-digit mobile number'
      });
    }

    const cleanEmail = email && String(email).trim() ? String(email).toLowerCase().trim() : null;

    // Check duplicate phone
    const existingPhone = await prisma.staffMember.findFirst({
      where: {
        OR: [{ phone: rawPhone }, ...buildPhoneOrConditions(rawPhone, phone10, false)]
      }
    });
    if (existingPhone) {
      return res.status(400).json({
        success: false,
        message: 'A staff member with this mobile number already exists'
      });
    }

    // Check duplicate email (only when provided)
    if (cleanEmail) {
      const existingEmail = await prisma.staffMember.findUnique({
        where: { email: cleanEmail }
      });
      if (existingEmail) {
        return res.status(400).json({
          success: false,
          message: 'A staff member with this email already exists'
        });
      }
    }

    // Verify role exists
    const role = await prisma.role.findUnique({
      where: { id: roleId }
    });
    if (!role) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role ID'
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newStaff = await prisma.staffMember.create({
      data: {
        name: name.trim(),
        email: cleanEmail,
        phone: phone10,
        password: hashedPassword,
        roleId,
        isActive: true,
        createdBy: req.user.name || req.user.phone || req.user.email
      },
      include: {
        role: true
      },
      omit: { password: true }
    });

    return res.status(201).json({
      success: true,
      message: `Staff account created for ${newStaff.name} (${newStaff.role.displayName})`,
      staff: newStaff
    });
  } catch (error) {
    console.error('Create staff error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create staff member',
      error: error.message
    });
  }
}

/**
 * Update staff member (Admin only)
 */
async function updateStaff(req, res) {
  try {
    const { id } = req.params;
    const { name, email, phone, roleId, isActive, password } = req.body;

    const data = {};
    if (name) data.name = name.trim();
    if (email !== undefined) {
      data.email = email && String(email).trim() ? String(email).toLowerCase().trim() : null;
    }
    if (phone !== undefined) {
      const rawPhone = String(phone || '').trim();
      if (!rawPhone) {
        data.phone = null;
      } else {
        const phone10 = normalizePhone10(rawPhone);
        if (!phone10) {
          return res.status(400).json({
            success: false,
            message: 'Please enter a valid 10-digit mobile number'
          });
        }
        const duplicatePhone = await prisma.staffMember.findFirst({
          where: {
            id: { not: id },
            OR: [{ phone: rawPhone }, ...buildPhoneOrConditions(rawPhone, phone10, false)]
          }
        });
        if (duplicatePhone) {
          return res.status(400).json({
            success: false,
            message: 'A staff member with this mobile number already exists'
          });
        }
        data.phone = phone10;
      }
    }
    if (roleId) {
      const role = await prisma.role.findUnique({ where: { id: roleId } });
      if (!role) {
        return res.status(400).json({ success: false, message: 'Invalid role ID' });
      }
      data.roleId = roleId;
    }
    if (typeof isActive === 'boolean') data.isActive = isActive;
    if (password && password.trim()) {
      data.password = await bcrypt.hash(password.trim(), 10);
    }

    const updated = await prisma.staffMember.update({
      where: { id },
      data,
      include: { role: true },
      omit: { password: true }
    });

    return res.status(200).json({
      success: true,
      message: 'Staff member updated successfully',
      staff: updated
    });
  } catch (error) {
    console.error('Update staff error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update staff member',
      error: error.message
    });
  }
}

/**
 * Delete / deactivate staff member (Admin only)
 */
async function deleteStaff(req, res) {
  try {
    const { id } = req.params;

    // Prevent deleting own account
    if (req.user.staffId === id || req.user.id === id) {
      return res.status(400).json({
        success: false,
        message: 'You cannot delete your own account'
      });
    }

    await prisma.staffMember.delete({
      where: { id }
    });

    return res.status(200).json({
      success: true,
      message: 'Staff member deleted successfully'
    });
  } catch (error) {
    console.error('Delete staff error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete staff member',
      error: error.message
    });
  }
}

/**
 * List active Site / Civil Engineers for Inspection Request assignment
 */
async function listEngineers(req, res) {
  try {
    const staff = await prisma.staffMember.findMany({
      where: { isActive: true },
      include: {
        role: {
          select: { id: true, name: true, displayName: true }
        }
      },
      omit: { password: true },
      orderBy: { name: 'asc' }
    });

    const engineers = staff
      .filter((s) => {
        const rName = String(s.role?.name || '').toUpperCase();
        return rName === 'CIVIL_ENGINEER' || rName.includes('ENGINEER');
      })
      .map((s) => ({
        id: s.id,
        name: s.name,
        phone: s.phone || '',
        email: s.email || '',
        role: s.role?.displayName || 'Site Engineer',
        source: 'staff'
      }));

    return res.status(200).json({
      success: true,
      count: engineers.length,
      engineers
    });
  } catch (error) {
    console.error('List engineers error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to list site engineers',
      error: error.message
    });
  }
}

module.exports = {
  loginStaff,
  getStaffProfile,
  listStaff,
  listEngineers,
  createStaff,
  updateStaff,
  deleteStaff
};

