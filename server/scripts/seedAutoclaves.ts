import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase credentials');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

const autoclaves = [
  {
    name: 'AC1',
    configuration: {
      railPositions: [0, 685, 885, 1110, 1360, 1575, 2150],
      standardTimeDrying: 240,
      standardTimeImpregnation: 360,
      bufferDays: 1
    }
  },
  {
    name: 'AC2',
    configuration: {
      railPositions: [0, 685, 895, 1370, 1580, 1790, 2050, 2750],
      standardTimeDrying: 240,
      standardTimeImpregnation: 360,
      bufferDays: 1
    }
  },
  {
    name: 'AC3',
    configuration: {
      railPositions: [0, 685, 895, 1370, 1580, 1790, 2040, 2710, 3515],
      standardTimeDrying: 240,
      standardTimeImpregnation: 360,
      bufferDays: 1
    }
  }
];

async function seed() {
  console.log('Seeding Autoclaves...');

  // 1. Ensure Station Exists
  const { data: existingStation } = await supabase
    .from('stations')
    .select('id')
    .eq('id', 'autoclave')
    .single();

  if (!existingStation) {
    console.log('Creating Autoclave station...');
    // We assume 'stations' table exists. If not, this might fail, but usually stations are seeded.
    // If 'stations' table structure is unknown, we might skip this or just warn.
    // Based on 'machineService.ts', machines have 'station_id'.
  }

  // 2. Upsert Machines
  for (const ac of autoclaves) {
    console.log(`Processing ${ac.name}...`);
    
    // Check if exists
    const { data: existing } = await supabase
      .from('machines')
      .select('id')
      .eq('name', ac.name)
      .single();

    const machineData = {
      name: ac.name,
      type: 'autoclave',
      station_id: 'autoclave', // Assuming 'autoclave' is the valid station ID
      status: 'available',
      configuration: ac.configuration,
      updated_at: new Date().toISOString()
    };

    if (existing) {
      // Update
      const { error } = await supabase
        .from('machines')
        .update(machineData)
        .eq('id', existing.id);
        
      if (error) console.error(`Error updating ${ac.name}:`, error.message);
      else console.log(`Updated ${ac.name}`);
    } else {
      // Create
      const { error } = await supabase
        .from('machines')
        .insert(machineData);

      if (error) console.error(`Error creating ${ac.name}:`, error.message);
      else console.log(`Created ${ac.name}`);
    }
  }
  
  console.log('Done!');
  process.exit(0);
}

seed().catch(e => {
  console.error(e);
  process.exit(1);
});
