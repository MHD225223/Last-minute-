import type { Point } from "./types";

export const CAMPUS_SOURCE = "https://data.ny.gov/d/irqs-74ez";
export const CAMPUS_CHECKED = "2026-12-05";
export const MTA_PLANNER = "https://www.mta.info/";
export const MTA_OUTAGES = "https://www.mta.info/elevator-escalator-status";
export const CUNY_MAP = "https://www.cuny.edu/cuny_reusable_comp/campus-map/";

export interface BuildingAccess {
  building: string;
  entrance: string;
  elevator: string | null;
  source: string;
  publisher: string;
}

export interface Campus extends Point {
  id: string;
  name: string;
  address: string;
  directions: string;
  access?: BuildingAccess;
}

// CUNY Global Search institution IDs joined to NY Open Data's CUNY campus
// locations. These are campus reference points, not coordinates of entrances.
export const campuses: Campus[] = [
  {
    id: "BAR01", name: "Baruch College", address: "55 Lexington Avenue at East 24th Street, Manhattan",
    lat: 40.740977, lon: -73.984252, directions: "https://baruch.cuny.edu/campus-map-and-directions/",
    access: {
      building: "Newman Vertical Campus",
      entrance: "At East 24th Street and Lexington Avenue, use the ramp to the right of the stairs. The far-right door has an automatic opener.",
      elevator: "From the 24th Street entrance, turn left after the turnstile for the ground-floor elevator bank. The local elevator serves every floor.",
      publisher: "Baruch Writing Center", source: "https://blogs.baruch.cuny.edu/writingcenter/studentresources/accessibility/",
    },
  },
  {
    id: "BMC01", name: "Borough of Manhattan Community College", address: "199 Chambers Street, Manhattan",
    lat: 40.717367, lon: -74.012178, directions: "https://www.bmcc.cuny.edu/about-bmcc/directions/",
    access: {
      building: "199 Chambers Street",
      entrance: "BMCC’s Office of Accessibility lists the accessible entrance for this building at 77 Harrison Street.",
      elevator: null,
      publisher: "BMCC Office of Accessibility", source: "https://www.bmcc.cuny.edu/student-affairs/accessibility/",
    },
  },
  {
    id: "BCC01", name: "Bronx Community College", address: "2155 University Avenue, Bronx",
    lat: 40.856673, lon: -73.910127, directions: "https://www.bcc.cuny.edu/about-bcc/directions-parking/",
  },
  {
    id: "BKL01", name: "Brooklyn College", address: "2900 Bedford Avenue, Brooklyn",
    lat: 40.630276, lon: -73.955545, directions: "https://www.brooklyn.edu/admissions-aid/take-the-next-step/visit/directions/",
  },
  {
    id: "CTY01", name: "City College of New York", address: "160 Convent Avenue, Manhattan",
    lat: 40.819548, lon: -73.949518, directions: "https://www.ccny.cuny.edu/about/directions",
    access: {
      building: "North Academic Center",
      entrance: "The accessible entrance at West 137th Street and Convent Avenue requires a card.",
      elevator: "City College lists elevators throughout the North Academic Center.",
      publisher: "City College AccessAbility Center", source: "https://www.ccny.cuny.edu/accessability/campus-accessibility",
    },
  },
  {
    id: "CSI01", name: "College of Staten Island", address: "2800 Victory Boulevard, Staten Island",
    lat: 40.608648, lon: -74.153563, directions: "https://www.csi.cuny.edu/campus-life/transportation-parking",
  },
  {
    id: "GRD01", name: "CUNY Graduate Center", address: "365 Fifth Avenue, Manhattan",
    lat: 40.748724, lon: -73.984205, directions: "https://www.gc.cuny.edu/student-disability-services/accessible-transit",
    access: {
      building: "365 Fifth Avenue",
      entrance: "The northernmost Fifth Avenue door opens automatically. Access-A-Ride drops passengers at the front entrance.",
      elevator: null,
      publisher: "Graduate Center Student Disability Services", source: "https://www.gc.cuny.edu/student-disability-services/accessible-transit",
    },
  },
  {
    id: "NCC01", name: "Guttman Community College", address: "50 West 40th Street, Manhattan",
    lat: 40.752846, lon: -73.984133, directions: "https://guttman.cuny.edu/admissions/visit/",
  },
  {
    id: "HOS01", name: "Hostos Community College", address: "500 Grand Concourse, Bronx",
    lat: 40.817828, lon: -73.926862, directions: "https://www.hostos.cuny.edu/culturearts/geninfo/directions.shtml",
  },
  {
    id: "HTR01", name: "Hunter College", address: "695 Park Avenue, Manhattan",
    lat: 40.768731, lon: -73.964915, directions: "https://www.hunter.cuny.edu/about/campus-information/68th-street-campus/",
    access: {
      building: "Main Library, 68th Street campus",
      entrance: "The library identifies the third-floor entrance across the skybridge from the West Building as accessible.",
      elevator: "Hunter Libraries lists accessible elevators serving all floors of the Main Library.",
      publisher: "Hunter College Libraries", source: "https://library.hunter.cuny.edu/students-disabilities",
    },
  },
  {
    id: "JJC01", name: "John Jay College of Criminal Justice", address: "524 West 59th Street, Manhattan",
    lat: 40.769939, lon: -73.986469, directions: "https://www.jjay.cuny.edu/about/directions",
    access: {
      building: "Lloyd Sealy Library, Haaren Hall",
      entrance: "The library lists wheelchair-accessible routes from 524 West 59th Street and 860 Eleventh Avenue. The closest accessible entrance is at 899 Tenth Avenue.",
      elevator: "For lift access from the Tenth Avenue entrance to the library, request ID activation through Accessibility Services or ask Public Safety to call the elevator for a single visit.",
      publisher: "John Jay College Library", source: "https://www.lib.jjay.cuny.edu/accessibility",
    },
  },
  {
    id: "KCC01", name: "Kingsborough Community College", address: "2001 Oriental Boulevard, Brooklyn",
    lat: 40.578349, lon: -73.934465, directions: "https://www.kbcc.cuny.edu/campus_info/maps_directions.html",
  },
  {
    id: "LAG01", name: "LaGuardia Community College", address: "31-10 Thomson Avenue, Long Island City, Queens",
    lat: 40.743951, lon: -73.935154, directions: "https://guides.laguardia.edu/first_year_student_success/maps",
  },
  {
    id: "LEH01", name: "Lehman College", address: "250 Bedford Park Boulevard West, Bronx",
    lat: 40.873442, lon: -73.889361, directions: "https://lcw.lehman.cuny.edu/admissions/maps-and-directions/",
  },
  {
    id: "MHC01", name: "Macaulay Honors College", address: "35 West 67th Street, Manhattan",
    lat: 40.77384, lon: -73.9802, directions: "https://macaulay.cuny.edu/directions/",
  },
  {
    id: "MEC01", name: "Medgar Evers College", address: "1650 Bedford Avenue, Brooklyn",
    lat: 40.66624, lon: -73.957349, directions: "https://www.mec.cuny.edu/about/campus-map/",
  },
  {
    id: "NYT01", name: "New York City College of Technology", address: "300 Jay Street, Brooklyn",
    lat: 40.695507, lon: -73.987882, directions: "https://www.citytech.cuny.edu/about-us/directions.aspx",
  },
  {
    id: "QNS01", name: "Queens College", address: "65-30 Kissena Boulevard, Flushing, Queens",
    lat: 40.736316, lon: -73.820035, directions: "https://www.qc.cuny.edu/a/directions/",
    access: {
      building: "Rosenthal Library",
      entrance: "Queens College identifies accessible doors on the north and south sides of the library.",
      elevator: null,
      publisher: "Queens College Office for Students with Disabilities & Access", source: "https://www.qc.cuny.edu/osda/accessibility-on-campus/",
    },
  },
  {
    id: "QCC01", name: "Queensborough Community College", address: "222-05 56th Avenue, Bayside, Queens",
    lat: 40.75615, lon: -73.75755, directions: "https://www.qcc.cuny.edu/about/getting-here.html",
  },
  {
    id: "SOJ01", name: "Craig Newmark Graduate School of Journalism", address: "219 West 40th Street, Manhattan",
    lat: 40.755343, lon: -73.988846, directions: "https://www.journalism.cuny.edu/map-and-directions/",
  },
  {
    id: "SLU01", name: "School of Labor and Urban Studies", address: "25 West 43rd Street, Manhattan",
    lat: 40.75541, lon: -73.98184, directions: "https://slu.cuny.edu/contacts/",
  },
  {
    id: "LAW01", name: "School of Law", address: "2 Court Square, Long Island City, Queens",
    lat: 40.747639, lon: -73.943676, directions: "https://www.law.cuny.edu/about-us/directions/",
  },
  {
    id: "MED01", name: "School of Medicine", address: "160 Convent Avenue, Manhattan",
    lat: 40.819548, lon: -73.949518, directions: "https://www.ccny.cuny.edu/about/campusmap",
  },
  {
    id: "SPS01", name: "School of Professional Studies", address: "119 West 31st Street, Manhattan",
    lat: 40.748151, lon: -73.989723, directions: "https://sps.cuny.edu/directions",
  },
  {
    id: "SPH01", name: "School of Public Health", address: "55 West 125th Street, Manhattan",
    lat: 40.80771, lon: -73.9442, directions: "https://sph.cuny.edu/about/contact-us/",
  },
  {
    id: "YRK01", name: "York College", address: "94-20 Guy R. Brewer Boulevard, Jamaica, Queens",
    lat: 40.702821, lon: -73.795776, directions: "https://www.york.cuny.edu/about/directions",
  },
];

export function getCampus(id: string): Campus | undefined {
  const code = id.trim().toUpperCase();
  return campuses.find((campus) => campus.id === code);
}
