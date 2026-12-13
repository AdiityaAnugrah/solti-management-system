import {acceptAppDialogs} from './browser-dialogs.mjs';
import { chromium,expect } from '@playwright/test';
import mysql from 'mysql2/promise';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { createServer } from 'vite';
import { resolve } from 'node:path';
const database='solti_test_rbacui_'+Date.now()+'_'+randomBytes(3).toString('hex');
const db=await mysql.createConnection({host:'127.0.0.1',user:'root',password:'',multipleStatements:true});
let browser,app,vite,pool;const errors=[];const password='BrowserFixture!1234';
try{
 await db.query(`CREATE DATABASE \`${database}\` CHARACTER SET utf8mb4`);await db.query(`USE \`${database}\``);
 for(const file of ['001_foundation.sql','002_rbac.sql','003_rbac_integrity.sql','004_operations.sql','005_reservations.sql','006_sales.sql','007_units.sql','008_categories.sql'])await db.query(await readFile('database/migrations/'+file,'utf8'));
 process.env.DB_NAME=database;process.env.APP_ORIGIN='http://127.0.0.1:5175';process.env.SOLTI_API_URL='http://127.0.0.1:4313';
 const {bootstrapDeveloper}=await import('../backend/dist/bootstrap.js');await bootstrapDeveloper({name:'Developer Pengujian',username:'devbrowser',password});
 pool=(await import('../backend/dist/db.js')).pool;const {createApp}=await import('../backend/dist/app.js');app=await createApp();await app.listen({host:'127.0.0.1',port:4313});
 vite=await createServer({root:resolve('frontend'),configFile:resolve('frontend/vite.config.ts'),server:{host:'127.0.0.1',port:5175,strictPort:true}});await vite.listen();
 browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:1440,height:1000}});page.setDefaultTimeout(15000);await acceptAppDialogs(page);page.on('pageerror',e=>errors.push(e.message));
 async function login(target,username){await target.goto('http://127.0.0.1:5175');await target.getByRole('button',{name:'Masuk',exact:true}).click();const dialog=target.getByRole('dialog');await dialog.getByLabel('Username atau email',{exact:true}).fill(username);await dialog.getByLabel('Kata sandi',{exact:true}).fill(password);await dialog.getByRole('button',{name:'Masuk',exact:true}).click();await expect(dialog).not.toBeVisible();}
 await login(page,'devbrowser');await expect(page.getByText('Developer · Tingkat 100',{exact:true})).toBeVisible();console.log('PASS RBAC browser: login username Developer, tingkat 100 tampil.');
 await page.getByRole('link',{name:'Pengaturan',exact:true}).click();await page.getByRole('button',{name:'Tim & akses',exact:true}).click();
 await page.getByRole('button',{name:'Tambah pengguna',exact:true}).click();let dialog=page.getByRole('dialog');await dialog.getByLabel('Nama lengkap').fill('Pemilik Browser');await dialog.getByLabel('Username',{exact:true}).fill('ownerbrowser');await dialog.getByLabel('Role',{exact:true}).selectOption('owner');await dialog.getByLabel('Kata sandi awal',{exact:true}).fill(password);await dialog.getByRole('button',{name:'Simpan pengguna',exact:true}).click();await expect(dialog).not.toBeVisible();await expect(page.getByRole('cell',{name:'ownerbrowser',exact:true})).toBeVisible();console.log('PASS RBAC browser: Developer membuat akun Pemilik lewat antarmuka.');
 await page.getByRole('button',{name:'Role & matriks izin',exact:true}).click();await expect(page.getByRole('heading',{name:'Role & tingkatan akses'})).toBeVisible();await page.screenshot({path:'docs/browser-rbac-hierarchy.png',fullPage:true});
 await page.getByRole('button',{name:'Buat role',exact:true}).click();dialog=page.getByRole('dialog');await dialog.getByLabel('Nama role',{exact:true}).fill('Pengamat Bar');await dialog.getByLabel('Kode role',{exact:true}).fill('pengamat_bar');await dialog.getByLabel('Tingkat akses',{exact:true}).fill('35');
 for(const name of ['Lihat ringkasan','Lihat profil dan preferensi','Lihat daftar bahan','Lihat saldo dan mutasi stok'])await dialog.getByRole('checkbox',{name:new RegExp('^'+name)}).check();
 await page.screenshot({path:'docs/browser-rbac-permissions.png',fullPage:true});await dialog.getByRole('button',{name:'Simpan role',exact:true}).click();await expect(dialog).not.toBeVisible();await expect(page.locator('.role-summary').getByText('Pengamat Bar',{exact:true})).toBeVisible();console.log('PASS RBAC browser: role khusus tingkat 35 dengan matriks izin tersimpan.');
 await page.getByRole('button',{name:'Akun pengguna',exact:true}).click();await page.getByRole('button',{name:'Tambah pengguna',exact:true}).click();dialog=page.getByRole('dialog');await dialog.getByLabel('Nama lengkap').fill('Pengamat Uji');await dialog.getByLabel('Username',{exact:true}).fill('barbrowser');await dialog.getByLabel('Role',{exact:true}).selectOption('pengamat_bar');await dialog.getByLabel('Kata sandi awal',{exact:true}).fill(password);await dialog.getByRole('button',{name:'Simpan pengguna',exact:true}).click();await expect(dialog).not.toBeVisible();console.log('PASS RBAC browser: role khusus dapat ditugaskan ke akun baru.');
 const staff=await browser.newPage({viewport:{width:360,height:800}});staff.setDefaultTimeout(15000);staff.on('pageerror',e=>errors.push(e.message));await login(staff,'barbrowser');await expect(staff.getByRole('heading',{name:'Ringkasan usaha'})).toBeVisible();
 await staff.getByRole('button',{name:'Buka navigasi'}).click();await expect(staff.getByRole('link',{name:'Bahan & stok',exact:true})).toBeVisible();await expect(staff.getByRole('link',{name:'Resep & harga',exact:true})).toHaveCount(0);await staff.getByRole('link',{name:'Bahan & stok',exact:true}).click();await expect(staff.getByRole('button',{name:'Tambah bahan',exact:true})).toHaveCount(0);
 const forbidden=await staff.request.get('http://127.0.0.1:5175/api/v1/users');expect(forbidden.status()).toBe(403);console.log('PASS RBAC browser: menu/tombol dibatasi dan API langsung tetap 403.');
 if(errors.length)throw Error(errors.join('; '));console.log('RESULT RBAC browser passed; 0 page errors; primary database unchanged.');
}finally{if(browser)await browser.close();if(vite)await vite.close();if(app)await app.close();if(pool)await pool.end();if(/^solti_test_rbacui_\d+_[a-f0-9]{6}$/.test(database))await db.query(`DROP DATABASE \`${database}\``);await db.end();}
