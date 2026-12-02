let jwt = require("jsonwebtoken");
let userModel = require("../model/userSchema");

const authMiddleware = async (req, res, next) => {
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    let token = req.headers.authorization.split(" ")[1];
    try {
      let decoded = jwt.verify(token, process.env.JWT_SECRET);

      req.user = await userModel.findById(decoded.id);
      if (!req.user) {
        return res.status(401).json({ mse: "User not found" });
      }
      
      next();
    } catch (error) {
      console.error(error);
      res.status(401).json({ mse: "Invalid token" });
    }
  } else {
    res.status(401).json({ mse: "Access denied. No token provided." });
  }
};
const adminMiddleware = async (req, res, next) => {
    if(req.user && req.user.isAdmin === true){ //undefined
        next();
    }else{
        res.status(403).json({ mse: "Access denied. Admin only." });
    }
}
module.exports = { authMiddleware, adminMiddleware };