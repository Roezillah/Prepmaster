import { AppState, Template } from './types';

export const TEMPLATES: Template[] = [
  {id:'b1',name:'Beef (bags)',category:'Protein',cookTimeMinutes:45,holdTimeMinutes:240},
  {id:'b2',name:'Black Beans (bags)',category:'Protein',cookTimeMinutes:45,holdTimeMinutes:240},
  {id:'b4',name:'Southwest Chicken (bags)',category:'Protein',cookTimeMinutes:45,holdTimeMinutes:240},
  {id:'b5',name:'Plant Protein',category:'Protein',cookTimeMinutes:45,holdTimeMinutes:240},
  {id:'n1',name:'Nacho Cheese Sauce (bags)',category:'Protein',cookTimeMinutes:30,holdTimeMinutes:480},
  {id:'s1',name:'Taco Shells (rows)',category:'Shells',cookTimeMinutes:180,holdTimeMinutes:1440},
  {id:'s2',name:'Tostada Shells (bags)',category:'Shells',cookTimeMinutes:180,holdTimeMinutes:1440},
  {id:'f1',name:'Nacho Chips (batches)',category:'Sides',cookTimeMinutes:30,holdTimeMinutes:1440},
  {id:'f2',name:'Twists (batches)',category:'Sides',cookTimeMinutes:30,holdTimeMinutes:1440},
  {id:'b3',name:'Mexican Rice (batches)',category:'Protein',cookTimeMinutes:45,holdTimeMinutes:240},
  {id:'b6',name:'Guacamole (bags)',category:'Sides',cookTimeMinutes:0,holdTimeMinutes:240},
  {id:'r5',name:'Sour Cream (600ml bottles)',category:'Dairy',cookTimeMinutes:0,holdTimeMinutes:240},
  {id:'r1',name:'Cali Ranch Sauce (sqz)',category:'Sauces',cookTimeMinutes:0,holdTimeMinutes:480},
  {id:'r2',name:'Creamy Jalapeno (sqz)',category:'Sauces',cookTimeMinutes:0,holdTimeMinutes:480},
  {id:'r3',name:'Hot Lava Sauce (sqz)',category:'Sauces',cookTimeMinutes:0,holdTimeMinutes:480},
  {id:'r4',name:'Jalapeños (jars)',category:'Sides',cookTimeMinutes:0,holdTimeMinutes:480},
];

export const PAGES_CFG = [
  {title:'MODULE 01: CORE PROTEIN & FRY MATRIX', sections:[
    {label:'RETHERM ITEMS', matcher: (t: Template) => (t.category==='Protein'||t.name.includes('Cheese'))&&!t.name.includes('Rice')},
    {label:'FRY ITEMS', matcher: (t: Template) => t.category==='Shells'||t.name.includes('Chips')||t.name.includes('Twists')}
  ]},
  {title:'MODULE 02: SECONDARY PREP & SAUCE RECAP', sections:[
    {label:'Bulk Grains (Mexican Rice)', matcher: (t: Template) => t.name.includes('Rice')},
    {label:'Primary Cold Prep (4H hold time)', matcher: (t: Template) => t.name.includes('Guacamole')||t.name.includes('Sour Cream')},
    {label:'Sauce Registry (8H hold time)', matcher: (t: Template) => (t.category==='Sauces'||t.category==='Dairy'||t.category==='Sides')&&!t.name.includes('Guacamole')&&!t.name.includes('Sour Cream')&&!t.name.includes('Chips')&&!t.name.includes('Twists')}
  ]}
];

export const INITIAL_STATE: AppState = {
  settings: {
    storeIdentity: '',
    numDrops: 6,
    openTime: '10:00',
    closeTime: '00:00',
    customDropTimes: [],
    profiles: [],
    activeProfileId: null
  },
  plan: [],
  workbook: {},
  sheets: [],
  openingMic: '',
  closingMic: '',
  activeMic: null,
  footerNotes: ['', ''],
  pendingTargets: null,
  pendingDrops: null
};
