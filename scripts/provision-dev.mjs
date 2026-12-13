import { bootstrapDeveloper } from '../backend/dist/bootstrap.js';
import { pool } from '../backend/dist/db.js';
try {let input='';for await(const chunk of process.stdin){input+=chunk;if(input.length>4096)throw new Error('Input bootstrap terlalu besar.');}const result=await bootstrapDeveloper(JSON.parse(input));console.log(JSON.stringify(result));}
finally{await pool.end();}
