// A renewal requires a fresh acceptance, never just more calls or retries.
export function windowFor(goal, start = Date.now()) {
  let steps = 0
  let accepted = 0
  return {
    accept() { accepted++ },
    tick(now = Date.now()) {
      if (steps < goal.limit && now - start < goal.hours * 3600000) {
        steps++
        return 'run'
      }
      if (!goal.autoRenew || !accepted) return 'wait'
      accepted = 0
      start = now
      steps = 1
      return 'renew'
    }
  }
}
export function unchanged(board) {
  return JSON.stringify([!!board.chief, board.tasks.map(t => [t.id,t.phase,t.repairs,t.digest])])
}
