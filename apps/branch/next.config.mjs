export default {
  distDir: process.env.BRANCH_ID ? `.next-${process.env.BRANCH_ID.toLowerCase()}` : '.next',
};
