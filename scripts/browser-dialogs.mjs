// Existing workflow tests interact with application dialogs rather than auto-accepting OS dialogs.
export function acceptAppDialogs(page,reason='Alasan pengujian transaksi'){
 let active=false;
 const handler=async()=>{if(active||page.isClosed())return;active=true;try{
  const dialog=page.getByRole('alertdialog');if(await dialog.count()){
   const input=dialog.getByLabel('Alasan tindakan');if(await input.count())await input.fill(reason);
   const action=dialog.getByRole('button',{name:/^(Ya, lanjutkan|Ya, keluar|Simpan alasan|Mengerti)$/});if(await action.count())await action.click();
  }
 }catch(error){if(!page.isClosed())throw error;}finally{active=false;}};
 page.on('dialog',dialog=>{void dialog.dismiss();throw Error('Native browser dialog unexpectedly appeared: '+dialog.type());});
 // Locator handlers run before Playwright actionability checks, including checks for modal closure.
 return page.addLocatorHandler(page.getByRole('alertdialog'),handler,{noWaitAfter:true});
}
