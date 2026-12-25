// Free-to-use photos from Unsplash (https://unsplash.com/license). Hotlinked, so no files are added to the repo.
// Every image sits on top of a CSS gradient and is hidden automatically if it fails to load,
// so a dead link never breaks the layout. Swap any ID below for another Unsplash photo.
const u = (id: string, w = 1400) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=70`;

export const IMAGES = {
  backdrop: u('photo-1451187580459-43490279c0fa', 1600),
  hero: u('photo-1556742049-0cfed4f6a45d', 1600),
  heroSm: u('photo-1556742049-0cfed4f6a45d', 900),
  support: u('photo-1522202176988-66273c2fd55f', 900),
  phone: u('photo-1511707171634-5f897ff02aa9', 800),
  students: u('photo-1523240795612-9a054b0db644', 800),
  laptop: u('photo-1498050108023-c5249f4df085', 800),
};

/** Cover photo per service group id (see lib/app-nav.ts). */
export const GROUP_IMAGES: Record<string, string> = {
  buy: IMAGES.phone,
  exams: u('photo-1434030216411-0b793f4b4173', 900),
  jamb: u('photo-1503676260728-1c00da094a0b', 900),
  school: IMAGES.students,
  docs: u('photo-1450101499163-c8848c66ca85', 900),
  book: u('photo-1456513080510-7bf3a84b82f8', 900),
  building: u('photo-1560518883-ce09059eeffa', 900),
  grid: IMAGES.laptop,
};
