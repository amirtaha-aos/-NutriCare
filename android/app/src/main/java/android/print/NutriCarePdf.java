package android.print;
import android.app.Activity;
import com.facebook.react.bridge.Promise;

// Android print callback constructors have package visibility.
public final class NutriCarePdf {
 private static boolean creatingPdf=false;
 public static void create(Activity activity,String html,String name,Promise promise){
  if(activity==null){promise.reject("PDF","Open the app before exporting.");return;}
  if(creatingPdf){promise.reject("PDF","A PDF is already being created.");return;}
  creatingPdf=true;
  activity.runOnUiThread(()->{
   final android.webkit.WebView web=new android.webkit.WebView(activity);
   web.getSettings().setJavaScriptEnabled(false);
   web.getSettings().setAllowFileAccess(false);
   web.getSettings().setBlockNetworkLoads(true);
   final java.io.File file=new java.io.File(activity.getCacheDir(),name.replaceAll("[^A-Za-z0-9._-]","_"));
   final boolean[] finished={false};
   final android.os.CancellationSignal cancellation=new android.os.CancellationSignal();
   final Runnable cleanup=()->{creatingPdf=false;web.destroy();};
   final android.os.Handler handler=new android.os.Handler(android.os.Looper.getMainLooper());
   handler.postDelayed(()->{if(!finished[0]){finished[0]=true;cancellation.cancel();cleanup.run();promise.reject("PDF","PDF export timed out. Try again.");}},60000);
   web.setWebViewClient(new android.webkit.WebViewClient(){
    boolean started=false;
    @Override public void onPageFinished(android.webkit.WebView view,String url){
     if(started||finished[0])return;started=true;
     final android.print.PrintDocumentAdapter adapter=web.createPrintDocumentAdapter("NutriCare");
     android.print.PrintAttributes attributes=new android.print.PrintAttributes.Builder().setMediaSize(android.print.PrintAttributes.MediaSize.ISO_A4).setResolution(new android.print.PrintAttributes.Resolution("pdf","PDF",300,300)).setMinMargins(android.print.PrintAttributes.Margins.NO_MARGINS).build();
     adapter.onStart();
     adapter.onLayout(null,attributes,cancellation,new android.print.PrintDocumentAdapter.LayoutResultCallback(){
      @Override public void onLayoutFailed(CharSequence error){if(finished[0])return;finished[0]=true;adapter.onFinish();cleanup.run();promise.reject("PDF",String.valueOf(error));}
      @Override public void onLayoutFinished(android.print.PrintDocumentInfo info,boolean changed){
       if(finished[0])return;
       try{
        final android.os.ParcelFileDescriptor descriptor=android.os.ParcelFileDescriptor.open(file,android.os.ParcelFileDescriptor.MODE_CREATE|android.os.ParcelFileDescriptor.MODE_TRUNCATE|android.os.ParcelFileDescriptor.MODE_READ_WRITE);
        adapter.onWrite(new android.print.PageRange[]{android.print.PageRange.ALL_PAGES},descriptor,cancellation,new android.print.PrintDocumentAdapter.WriteResultCallback(){
         @Override public void onWriteFailed(CharSequence error){try{descriptor.close();}catch(Exception ignored){}if(finished[0])return;finished[0]=true;adapter.onFinish();cleanup.run();promise.reject("PDF",String.valueOf(error));}
         @Override public void onWriteFinished(android.print.PageRange[] ranges){
          try{
           descriptor.close();if(finished[0])return;finished[0]=true;
           if(android.os.Build.VERSION.SDK_INT>=29){
            android.content.ContentValues values=new android.content.ContentValues();values.put(android.provider.MediaStore.Downloads.DISPLAY_NAME,file.getName());values.put(android.provider.MediaStore.Downloads.MIME_TYPE,"application/pdf");values.put(android.provider.MediaStore.Downloads.IS_PENDING,1);
            android.net.Uri target=activity.getContentResolver().insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI,values);
            if(target==null)throw new java.io.IOException("Downloads unavailable");
            try(java.io.InputStream input=new java.io.FileInputStream(file);java.io.OutputStream output=activity.getContentResolver().openOutputStream(target)){byte[] buffer=new byte[16384];int count;while((count=input.read(buffer))!=-1)output.write(buffer,0,count);}
            catch(Exception e){activity.getContentResolver().delete(target,null,null);throw e;}
            values.clear();values.put(android.provider.MediaStore.Downloads.IS_PENDING,0);activity.getContentResolver().update(target,values,null,null);
           }else{
            java.io.File target=new java.io.File(android.os.Environment.getExternalStoragePublicDirectory(android.os.Environment.DIRECTORY_DOWNLOADS),file.getName());
            try(java.io.InputStream input=new java.io.FileInputStream(file);java.io.OutputStream output=new java.io.FileOutputStream(target)){byte[] buffer=new byte[16384];int count;while((count=input.read(buffer))!=-1)output.write(buffer,0,count);}
           }
           adapter.onFinish();cleanup.run();promise.resolve(file.getAbsolutePath());
          }catch(Exception e){adapter.onFinish();cleanup.run();promise.reject("PDF","Could not save PDF in Downloads: "+e.getMessage());}
         }
        });
       }catch(Exception e){finished[0]=true;adapter.onFinish();cleanup.run();promise.reject("PDF",e.getMessage());}
      }
     },null);
    }
   });
   web.loadDataWithBaseURL(null,html,"text/html","UTF-8",null);
  });
 }
}
