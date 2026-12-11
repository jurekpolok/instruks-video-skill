import { stepPerson, lineup, machine } from './actors.js';
import { deviceScreen, pictureInsert, signLabel, warning, stepsOverview, summary, titleCard, checklist } from './ui.js';
export const SCENE_TYPES = { 'step-person': stepPerson, lineup, checklist, 'device-screen': deviceScreen, 'picture-insert': pictureInsert, 'sign-label': signLabel, machine, warning, 'steps-overview': stepsOverview, summary, 'title-card': titleCard };
