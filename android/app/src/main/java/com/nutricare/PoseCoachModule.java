package com.nutricare;
import android.app.Activity;import android.content.Intent;
import com.facebook.react.bridge.*;
public final class PoseCoachModule extends ReactContextBaseJavaModule {
 private Promise pending;
 public PoseCoachModule(ReactApplicationContext context){super(context);context.addActivityEventListener(new BaseActivityEventListener(){
  @Override public void onActivityResult(Activity activity,int request,int result,Intent data){if(request!=9130)return;Promise p=pending;pending=null;if(p==null)return;if(result!=Activity.RESULT_OK||data==null){p.reject("CANCELLED","Camera session closed.");return;}
   WritableMap value=Arguments.createMap();value.putInt("correctReps",data.getIntExtra("correct",0));value.putInt("incorrectReps",data.getIntExtra("incorrect",0));value.putInt("totalReps",data.getIntExtra("correct",0)+data.getIntExtra("incorrect",0));value.putDouble("durationSeconds",data.getLongExtra("duration",0)/1000.0);value.putInt("trackedFrames",data.getIntExtra("frames",0));value.putString("source","camera-pose");p.resolve(value);
  }});}
 @Override public String getName(){return "PoseCoach";}
 @ReactMethod public void start(String type,Promise promise){if(!type.equals("squat")&&!type.equals("pushup")){promise.reject("EXERCISE","Live tracking supports squats and push-ups.");return;}Activity a=getCurrentActivity();if(a==null||pending!=null){promise.reject("BUSY","Camera session is unavailable.");return;}pending=promise;try{a.startActivityForResult(new Intent(a,PoseCoachActivity.class).putExtra("exercise",type),9130);}catch(Exception e){pending=null;promise.reject("CAMERA",e);}}
}
