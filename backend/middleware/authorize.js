/**
 * Role-based authorization middleware factory.
 * Restricts route access to users whose req.user.role is included in allowedRoles.
 *
 * @param {...string} allowedRoles - Roles permitted to access the route
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you do not have permission to perform this action.',
      });
    }
    next();
  };
};

module.exports = authorize;
