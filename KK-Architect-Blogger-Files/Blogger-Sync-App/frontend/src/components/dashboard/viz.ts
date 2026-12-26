// Chart colors (validated with the dataviz palette validator, light surface #ffffff).
// Workflow stages are ordered, so they use one blue ramp light→dark (ordinal check: PASS).
export const STAGE = { Draft: '#84b9f3', Submitted: '#2370cd', Published: '#0f4a96' } as const
// Two categorical series: slot 1 blue, slot 2 orange (orange < 3:1 → legend + table view provided).
export const SERIES = { s1: '#257de0', s2: '#f47230' } as const
export const TEXT = { primary: '#242424', secondary: '#616161', grid: '#ececec' } as const
export const nf = new Intl.NumberFormat('en-GB')
