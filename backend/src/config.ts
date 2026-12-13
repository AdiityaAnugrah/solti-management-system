import dotenv from 'dotenv';import {fileURLToPath} from 'node:url';import{parseEnvironment}from'./environment.js';
dotenv.config({path:fileURLToPath(new URL('../.env',import.meta.url)),quiet:true});
export const config=parseEnvironment(process.env);
