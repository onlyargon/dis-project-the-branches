export default function config(phase) {
  return {
    devIndicators: false,
    distDir: phase === 'phase-development-server' && process.env.BRANCH_ID
      ? `.next-${process.env.BRANCH_ID.toLowerCase()}`
      : '.next',
  };
}
