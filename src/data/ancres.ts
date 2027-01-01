import { slugify } from './projects';

export const ancreExperience = (xp: { role: string; company: string }) => slugify(`${xp.role} ${xp.company}`);
export const ancreEngagement = (engagement: { title: string }) => slugify(engagement.title);
