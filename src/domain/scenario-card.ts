const ratios = [4 / 5, 3 / 2, 1, 2 / 3, 4 / 3, 4 / 5, 3 / 2, 1, 2 / 3, 4 / 3, 4 / 5, 1];

export function scenarioCardRatio(index: number) {
  return ratios[index % ratios.length] ?? 1;
}
