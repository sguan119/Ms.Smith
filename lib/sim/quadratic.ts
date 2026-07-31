export type Vec2 = [number, number];
export type Vec2Like = readonly [number, number];
export type Matrix2 = readonly [number, number, number, number];

export type QuadraticParameters = {
  lambda: Vec2Like;
  rotation: number;
};

export type OptimizerParameters = QuadraticParameters & {
  optimizer: "gd" | "momentum" | "precond";
  eta: number;
  beta: number;
  precondBasis?: "eigen" | "screen";
  precondDiag?: Vec2Like;
};

export const QUADRATIC_CONSTANTS = Object.freeze({
  etaMin: 0.001,
  etaMax: 1.2,
  betaMin: 0,
  betaMax: 0.99,
  lambdaMin: 0.5,
  lambdaMax: 20,
  rotationMin: 0,
  rotationMax: 90,
  simulationStepMs: 90,
  maxSimulationSteps: 240,
  plotExtent: 6,
});

const radians = (degrees: number) => (degrees * Math.PI) / 180;

export function add(a: Vec2Like, b: Vec2Like): Vec2 {
  return [a[0] + b[0], a[1] + b[1]];
}

export function subtract(a: Vec2Like, b: Vec2Like): Vec2 {
  return [a[0] - b[0], a[1] - b[1]];
}

export function scale(value: Vec2Like, factor: number): Vec2 {
  return [value[0] * factor, value[1] * factor];
}

export function norm(value: Vec2Like): number {
  return Math.hypot(value[0], value[1]);
}

export function multiply(matrix: Matrix2, value: Vec2Like): Vec2 {
  return [
    matrix[0] * value[0] + matrix[1] * value[1],
    matrix[2] * value[0] + matrix[3] * value[1],
  ];
}

export function transpose(matrix: Matrix2): Matrix2 {
  return [matrix[0], matrix[2], matrix[1], matrix[3]];
}

export function multiplyMatrices(a: Matrix2, b: Matrix2): Matrix2 {
  return [
    a[0] * b[0] + a[1] * b[2],
    a[0] * b[1] + a[1] * b[3],
    a[2] * b[0] + a[3] * b[2],
    a[2] * b[1] + a[3] * b[3],
  ];
}

export function rotationMatrix(degrees: number): Matrix2 {
  const angle = radians(degrees);
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return [cosine, -sine, sine, cosine];
}

export function hessian(parameters: QuadraticParameters): Matrix2 {
  const basis = rotationMatrix(parameters.rotation);
  const diagonal: Matrix2 = [
    parameters.lambda[0],
    0,
    0,
    parameters.lambda[1],
  ];
  return multiplyMatrices(
    multiplyMatrices(basis, diagonal),
    transpose(basis),
  );
}

export function toEigenbasis(
  point: Vec2Like,
  parameters: QuadraticParameters,
): Vec2 {
  return multiply(transpose(rotationMatrix(parameters.rotation)), point);
}

export function fromEigenbasis(
  point: Vec2Like,
  parameters: QuadraticParameters,
): Vec2 {
  return multiply(rotationMatrix(parameters.rotation), point);
}

export function gradient(
  point: Vec2Like,
  parameters: QuadraticParameters,
): Vec2 {
  return multiply(hessian(parameters), point);
}

export function loss(point: Vec2, parameters: QuadraticParameters): number {
  const value = multiply(hessian(parameters), point);
  return 0.5 * (point[0] * value[0] + point[1] * value[1]);
}

export function multipliers(eta: number, lambda: Vec2Like): Vec2 {
  return [1 - eta * lambda[0], 1 - eta * lambda[1]];
}

export function criticalEta(lambda: Vec2Like): number {
  return 2 / Math.max(...lambda);
}

export function conditionNumber(lambda: Vec2Like): number {
  return Math.max(...lambda) / Math.min(...lambda);
}

export function isGdStable(eta: number, lambda: Vec2Like): boolean {
  return multipliers(eta, lambda).every((value) => Math.abs(value) < 1);
}

function matrixEigenvalues(matrix: Matrix2): Vec2 {
  const trace = matrix[0] + matrix[3];
  const determinant = matrix[0] * matrix[3] - matrix[1] * matrix[2];
  const discriminant = Math.max(0, trace * trace - 4 * determinant);
  const root = Math.sqrt(discriminant);
  return [(trace + root) / 2, (trace - root) / 2];
}

function momentumSpectralRadius(
  eta: number,
  beta: number,
  lambda: number,
): number {
  const trace = 1 + beta - eta * lambda;
  const discriminant = trace * trace - 4 * beta;
  if (discriminant < 0) return Math.sqrt(beta);
  const root = Math.sqrt(discriminant);
  return Math.max(
    Math.abs((trace + root) / 2),
    Math.abs((trace - root) / 2),
  );
}

/**
 * Returns the two per-mode contraction factors shown by the optimizer bench.
 * For momentum, each value is the spectral radius of that direction's
 * second-order recurrence. For preconditioning, the values are the
 * eigenvalues of I - ηPH, so they describe the effective geometry rather than
 * incorrectly reusing the raw Hessian eigenvalues.
 */
export function optimizerMultipliers(
  parameters: OptimizerParameters,
): Vec2 {
  if (parameters.optimizer === "gd") {
    return multipliers(parameters.eta, parameters.lambda);
  }
  if (parameters.optimizer === "momentum") {
    return [
      momentumSpectralRadius(
        parameters.eta,
        parameters.beta,
        parameters.lambda[0],
      ),
      momentumSpectralRadius(
        parameters.eta,
        parameters.beta,
        parameters.lambda[1],
      ),
    ];
  }
  const product = multiplyMatrices(
    preconditioner(parameters),
    hessian(parameters),
  );
  return matrixEigenvalues([
    1 - parameters.eta * product[0],
    -parameters.eta * product[1],
    -parameters.eta * product[2],
    1 - parameters.eta * product[3],
  ]);
}

export type OptimizerRegime = "stable" | "knife-edge" | "diverging";

export function optimizerRegime(
  parameters: OptimizerParameters,
): OptimizerRegime {
  const radius = Math.max(
    ...optimizerMultipliers(parameters).map((value) => Math.abs(value)),
  );
  if (radius < 1 - Number.EPSILON * 16) return "stable";
  if (radius <= 1 + Number.EPSILON * 16) return "knife-edge";
  return "diverging";
}

export function isOptimizerStable(parameters: OptimizerParameters): boolean {
  return optimizerRegime(parameters) === "stable";
}

export function preconditioner(parameters: OptimizerParameters): Matrix2 {
  const diagonal = parameters.precondDiag ?? [1, 1];
  const matrix: Matrix2 = [diagonal[0], 0, 0, diagonal[1]];
  if (parameters.precondBasis === "eigen") {
    const basis = rotationMatrix(parameters.rotation);
    return multiplyMatrices(
      multiplyMatrices(basis, matrix),
      transpose(basis),
    );
  }
  return matrix;
}

export function optimizerStep(
  point: Vec2Like,
  velocity: Vec2Like,
  parameters: OptimizerParameters,
): { point: Vec2; velocity: Vec2; update: Vec2; gradient: Vec2 } {
  const currentGradient = gradient(point, parameters);
  let nextVelocity: Vec2;
  let update: Vec2;

  if (parameters.optimizer === "momentum") {
    nextVelocity = add(scale(velocity, parameters.beta), currentGradient);
    update = scale(nextVelocity, -parameters.eta);
  } else if (parameters.optimizer === "precond") {
    nextVelocity = multiply(preconditioner(parameters), currentGradient);
    update = scale(nextVelocity, -parameters.eta);
  } else {
    nextVelocity = currentGradient;
    update = scale(currentGradient, -parameters.eta);
  }

  return {
    point: add(point, update),
    velocity: nextVelocity,
    update,
    gradient: currentGradient,
  };
}
