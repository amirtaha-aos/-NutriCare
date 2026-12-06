package com.nutricare;
import android.app.Activity;
import android.content.Intent;
import android.media.MediaPlayer;
import android.speech.RecognizerIntent;
import com.facebook.react.bridge.*;
import java.util.ArrayList;
public class NutriDeviceModule extends ReactContextBaseJavaModule {
 private Promise pending; private MediaPlayer player;
 private final BaseActivityEventListener listener=new BaseActivityEventListener(){
  @Override public void onActivityResult(Activity activity,int request,int result,Intent data){
   if(request!=9101&&request!=9102)return;
   Promise promise=pending;pending=null;if(promise==null)return;
   if(result!=Activity.RESULT_OK||data==null){promise.reject("CANCELLED","Selection cancelled.");return;}
   if(request==9101){ArrayList<String> words=data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);if(words==null||words.isEmpty())promise.reject("EMPTY","No speech recognized.");else promise.resolve(words.get(0));}
   else if(data.getData()!=null){promise.resolve(data.getData().toString());}else promise.reject("EMPTY","No audio selected.");
  }
 };
 public NutriDeviceModule(ReactApplicationContext context){super(context);context.addActivityEventListener(listener);}
 @Override public String getName(){return "NutriDevice";}
 @ReactMethod public void createCarePdf(String html,String name,Promise promise){android.print.NutriCarePdf.create(getCurrentActivity(),html,name,promise);}
 @ReactMethod public void recognize(String language,Promise promise){
  if(pending!=null){promise.reject("BUSY","Another selection is open.");return;}
  Activity activity=getCurrentActivity();if(activity==null){promise.reject("UNAVAILABLE","No active screen.");return;}
  Intent intent=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE,language);intent.putExtra(RecognizerIntent.EXTRA_PROMPT,"NutriCare voice input");
  try{pending=promise;activity.startActivityForResult(intent,9101);}catch(Exception e){pending=null;promise.reject("UNAVAILABLE","Speech recognition is not installed on this device. Use text chat.");}
 }
 @ReactMethod public void deliveryArea(String area,Promise promise){
  new Thread(()->{
   try{android.location.Geocoder coder=new android.location.Geocoder(getReactApplicationContext(),new java.util.Locale("fa","IR"));
    java.util.List<android.location.Address> matches=coder.getFromLocationName(area+", Iran",1);
    if(matches==null||matches.isEmpty()){promise.reject("LOCATION","No matching area. Enter coordinates or use current location.");return;}
    android.location.Address address=matches.get(0);WritableMap pos=Arguments.createMap();
    pos.putDouble("latitude",address.getLatitude());pos.putDouble("longitude",address.getLongitude());promise.resolve(pos);
   }catch(Exception e){promise.reject("LOCATION","Area lookup unavailable. Enter coordinates or use current location.");}
  }).start();
 }
 @ReactMethod public void deliveryLocation(Promise promise){
  android.location.LocationManager manager=(android.location.LocationManager)getReactApplicationContext().getSystemService(android.content.Context.LOCATION_SERVICE);
  try{
   java.util.List<String> providers=new java.util.ArrayList<>();
   if(manager.isProviderEnabled("network"))providers.add("network");
   if(getReactApplicationContext().checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION)==android.content.pm.PackageManager.PERMISSION_GRANTED && manager.isProviderEnabled("gps"))providers.add("gps");
   if(providers.isEmpty()){promise.reject("LOCATION","Enable location or enter the delivery area.");return;}
   android.os.Handler handler=new android.os.Handler(android.os.Looper.getMainLooper());
   android.location.LocationListener listener=new android.location.LocationListener(){
    boolean done=false;
    public void onLocationChanged(android.location.Location location){if(done)return;done=true;manager.removeUpdates(this);if(location==null){promise.reject("LOCATION","Location unavailable. Enter coordinates manually.");return;}WritableMap result=Arguments.createMap();result.putDouble("latitude",location.getLatitude());result.putDouble("longitude",location.getLongitude());promise.resolve(result);}
    public void onStatusChanged(String provider,int status,android.os.Bundle extras){}
    public void onProviderEnabled(String provider){}
    public void onProviderDisabled(String provider){}
   };
   for(String provider:providers){
    android.location.Location last=manager.getLastKnownLocation(provider);
    if(last!=null && android.os.SystemClock.elapsedRealtimeNanos()-last.getElapsedRealtimeNanos()<120000000000L){listener.onLocationChanged(last);return;}
   }
   for(String provider:providers)manager.requestLocationUpdates(provider,0,0,listener,android.os.Looper.getMainLooper());
   handler.postDelayed(()->listener.onLocationChanged((android.location.Location)null),12000);
  }catch(Exception e){promise.reject("LOCATION","Location unavailable. Enter coordinates manually.");}
 }
 @ReactMethod public void pickAudio(Promise promise){
  if(pending!=null){promise.reject("BUSY","Another selection is open.");return;}
  Activity activity=getCurrentActivity();if(activity==null){promise.reject("UNAVAILABLE","No active screen.");return;}
  Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT);intent.setType("audio/*");intent.addCategory(Intent.CATEGORY_OPENABLE);
  try{pending=promise;activity.startActivityForResult(intent,9102);}catch(Exception e){pending=null;promise.reject("UNAVAILABLE","Could not open audio picker.");}
 }
 @ReactMethod public void playAudio(String uri,Promise promise){
  try{if(player!=null)player.release();player=new MediaPlayer();player.setDataSource(getReactApplicationContext(),android.net.Uri.parse(uri));player.setOnPreparedListener(mp->{mp.start();promise.resolve(true);});player.setOnErrorListener((mp,what,extra)->{promise.reject("PLAYBACK","Cannot play this audio file.");return true;});player.prepareAsync();}catch(Exception e){promise.reject("PLAYBACK","Cannot play this audio file.");}
 }
 @ReactMethod public void pauseAudio(Promise promise){try{if(player!=null&&player.isPlaying())player.pause();promise.resolve(true);}catch(Exception e){promise.reject("PLAYBACK",e.getMessage());}}
 @ReactMethod public void resumeAudio(Promise promise){try{if(player!=null)player.start();promise.resolve(true);}catch(Exception e){promise.reject("PLAYBACK",e.getMessage());}}
 @ReactMethod public void stopAudio(){if(player!=null){player.release();player=null;}}
 @Override public void invalidate(){stopAudio();getReactApplicationContext().removeActivityEventListener(listener);if(pending!=null){pending.reject("CANCELLED","App closed.");pending=null;}super.invalidate();}
}
