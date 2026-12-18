const { getDB } = require('../config/database');
const cloudinary = require('../config/cloudinary');

exports.getAnalytics = async (req, res, next) => {
  try {
    const db = getDB();
    const [[users]] = await db.execute('SELECT COUNT(*) AS totalUsers FROM users');
    const [[papers]] = await db.execute('SELECT COUNT(*) AS totalPapers FROM papers');
    const [[downloads]] = await db.execute('SELECT COALESCE(SUM(downloads),0) AS totalDownloads FROM papers');
    const [mostDownloaded] = await db.execute("SELECT id, title, downloads, views FROM papers WHERE status='Approved' ORDER BY downloads DESC LIMIT 5");
    const [monthlyUploads] = await db.execute("SELECT MONTH(createdAt) AS _id, COUNT(*) AS count FROM papers WHERE YEAR(createdAt)=YEAR(CURRENT_DATE()) GROUP BY MONTH(createdAt) ORDER BY _id");
    return res.status(200).json({ success: true, data: { totalUsers: Number(users.totalUsers), totalPapers: Number(papers.totalPapers), totalDownloads: Number(downloads.totalDownloads), mostDownloaded, monthlyUploads } });
  } catch (err) { next(err); }
};

exports.updatePaperStatus = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body;
    if (!Number.isSafeInteger(id) || id <= 0) return res.status(400).json({ success: false, message: 'Invalid paper ID' });
    if (!['Approved', 'Rejected'].includes(status)) return res.status(400).json({ success: false, message: 'Invalid status' });
    const db = getDB();
    const [result] = await db.execute('UPDATE papers SET status=?, approved=?, updatedAt=CURRENT_TIMESTAMP WHERE id=?', [status, status === 'Approved', id]);
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Paper not found' });
    const [rows] = await db.execute('SELECT * FROM papers WHERE id=?', [id]);
    return res.status(200).json({ success: true, data: rows[0] });
  } catch (err) { next(err); }
};

exports.getPendingPapers = async (req, res, next) => {
  try {
    const db = getDB();

    const [papers] = await db.execute(
      `SELECT *
       FROM papers
       WHERE status = 'Pending'
       ORDER BY createdAt DESC`
    );

    return res.status(200).json({
      success: true,
      count: papers.length,
      data: papers
    });
  } catch (err) {
    next(err);
  }
};


exports.deletePaper = async (req, res, next) => {
  let paper;

  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid paper ID' });
    }

    const db = getDB();
    const [rows] = await db.execute('SELECT * FROM papers WHERE id=? LIMIT 1', [id]);

    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Paper not found' });
    }

    paper = rows[0];

    const connection = await db.getConnection();

    try {
      await connection.beginTransaction();
      await connection.execute('DELETE FROM bookmarks WHERE paper=?', [id]);
      await connection.execute('DELETE FROM comments WHERE paper=?', [id]);
      await connection.execute('DELETE FROM ratings WHERE paper=?', [id]);
      await connection.execute('DELETE FROM reports WHERE paper=?', [id]);
      await connection.execute('DELETE FROM papers WHERE id=?', [id]);
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    let cloudinaryDeleted = false;

    if (paper.public_id) {
      try {
        const result = await cloudinary.uploader.destroy(paper.public_id, {
          resource_type: paper.resource_type || 'raw',
          type: paper.type || 'upload',
          invalidate: true
        });
        cloudinaryDeleted = result.result === 'ok' || result.result === 'not found';

        if (!cloudinaryDeleted) {
          console.error('Cloudinary deletion was not confirmed:', result);
        }
      } catch (cloudinaryError) {
        console.error('Cloudinary PDF deletion failed:', cloudinaryError.message);
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Paper deleted successfully',
      data: { id, cloudinaryDeleted }
    });
  } catch (err) {
    next(err);
  }
};


// List users with academic details and uploaded paper counts
exports.getUsers = async (req, res, next) => {
  try {
    const db = getDB();
    const [users] = await db.execute(`
      SELECT
        u.id, u.name, u.email, u.role, u.avatar,
        u.college, cl.name AS collegeName,
        u.course, co.name AS courseName,
        u.branch, u.semester, u.isVerified,
        u.isBlocked, u.createdAt,
        COUNT(p.id) AS uploadedPapers
      FROM users u
      LEFT JOIN colleges cl ON cl.id = u.college
      LEFT JOIN courses co ON co.id = u.course
      LEFT JOIN papers p ON p.uploadedBy = u.id
      GROUP BY
        u.id, u.name, u.email, u.role, u.avatar,
        u.college, cl.name, u.course, co.name,
        u.branch, u.semester, u.isVerified,
        u.isBlocked, u.createdAt
      ORDER BY u.createdAt DESC
    `);

    return res.status(200).json({
      success: true,
      count: users.length,
      isOwner: Number(req.user.id) === Number(process.env.ADMIN_OWNER_ID),
      data: users
    });
  } catch (err) {
    next(err);
  }
};

// Block or unblock a non-admin account
exports.updateUserBlockStatus = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { isBlocked } = req.body;

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }

    if (typeof isBlocked !== 'boolean') {
      return res.status(400).json({ success: false, message: 'isBlocked must be true or false' });
    }

    if (Number(req.user.id) === id) {
      return res.status(400).json({ success: false, message: 'You cannot block your own account' });
    }

    const db = getDB();
    const [result] = await db.execute(
      "UPDATE users SET isBlocked=? WHERE id=? AND role <> 'Admin'",
      [isBlocked, id]
    );

    if (!result.affectedRows) {
      return res.status(404).json({
        success: false,
        message: 'User not found or cannot modify an admin account'
      });
    }

    return res.status(200).json({
      success: true,
      message: isBlocked ? 'User blocked successfully' : 'User unblocked successfully'
    });
  } catch (err) {
    next(err);
  }
};

// Only the configured owner can promote users to Admin
exports.promoteUserToAdmin = async (req, res, next) => {
  try {
    const ownerId = Number(process.env.ADMIN_OWNER_ID);
    const requesterId = Number(req.user.id);
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(ownerId) || ownerId <= 0 || requesterId !== ownerId) {
      return res.status(403).json({
        success: false,
        message: 'Only the configured website owner can promote users to Admin'
      });
    }

    if (!Number.isSafeInteger(id) || id <= 0 || id === ownerId) {
      return res.status(400).json({ success: false, message: 'Invalid target user ID' });
    }

    const db = getDB();
    const [result] = await db.execute(
      "UPDATE users SET role='Admin' WHERE id=? AND role <> 'Admin' AND isBlocked=FALSE",
      [id]
    );

    if (!result.affectedRows) {
      return res.status(404).json({
        success: false,
        message: 'User not found, already an Admin, or account is blocked'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'User promoted to Admin successfully'
    });
  } catch (err) {
    next(err);
  }
};
