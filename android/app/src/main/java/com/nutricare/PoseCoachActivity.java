package com.nutricare;

import android.Manifest;import android.content.Intent;import android.content.pm.PackageManager;import android.graphics.*;import android.media.AudioManager;import android.media.ToneGenerator;import android.os.*;import android.util.Size;import android.view.*;import android.widget.*;
import androidx.appcompat.app.AppCompatActivity;import androidx.camera.core.*;import androidx.camera.lifecycle.ProcessCameraProvider;import androidx.camera.view.PreviewView;import androidx.core.content.ContextCompat;
import com.google.common.util.concurrent.ListenableFuture;import com.google.mlkit.vision.common.InputImage;import com.google.mlkit.vision.pose.*;import com.google.mlkit.vision.pose.accurate.AccuratePoseDetectorOptions;
import com.nutricare.pose.PoseRepCounter;import java.util.concurrent.*;import java.util.concurrent.atomic.AtomicBoolean;import java.util.Locale;

public final class PoseCoachActivity extends AppCompatActivity {
 private PreviewView preview;private Skeleton overlay;private TextView totals,hint,angles,status;private Button startButton,muteButton;
 private PoseDetector detector;private ProcessCameraProvider provider;private final ExecutorService analyzer=Executors.newSingleThreadExecutor();private final AtomicBoolean processing=new AtomicBoolean();
 private final Handler main=new Handler(Looper.getMainLooper());private PoseRepCounter counter;private boolean running,front=true,sound=true,closed;private long activeSince,elapsed,lastFrame,feedbackUntil;private ToneGenerator tones;
 private String exercise;
 private final Runnable clock=new Runnable(){public void run(){if(closed)return;render();main.postDelayed(this,500);}};
 @Override public void onCreate(Bundle b){super.onCreate(b);getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);getWindow().setStatusBarColor(Color.rgb(17,38,31));getWindow().setNavigationBarColor(Color.rgb(17,38,31));exercise=getIntent().getStringExtra("exercise");if(!"squat".equals(exercise)&&!"pushup".equals(exercise)){finish();return;}counter=new PoseRepCounter(exercise);
  detector=PoseDetection.getClient(new AccuratePoseDetectorOptions.Builder().setDetectorMode(AccuratePoseDetectorOptions.STREAM_MODE).build());try{tones=new ToneGenerator(AudioManager.STREAM_MUSIC,80);}catch(Exception ignored){}
  buildUi();main.post(clock);
  if(ContextCompat.checkSelfPermission(this,Manifest.permission.CAMERA)!=PackageManager.PERMISSION_GRANTED)requestPermissions(new String[]{Manifest.permission.CAMERA},41);else connectCamera();
 }
 private int dp(int value){return Math.round(value*getResources().getDisplayMetrics().density);}
 private TextView text(String value,int size){TextView t=new TextView(this);t.setText(value);t.setTextSize(size);t.setTextColor(Color.WHITE);t.setPadding(dp(16),dp(6),dp(16),dp(6));return t;}
 private Button button(String label,Runnable action){Button b=new Button(this);b.setText(label);b.setTextColor(Color.WHITE);b.setBackgroundTintList(android.content.res.ColorStateList.valueOf(Color.rgb(37,103,79)));b.setOnClickListener(v->action.run());return b;}
 private void buildUi(){LinearLayout root=new LinearLayout(this);root.setFitsSystemWindows(true);root.setOrientation(LinearLayout.VERTICAL);root.setBackgroundColor(Color.rgb(17,38,31));setContentView(root);
  root.addView(text("squat".equals(exercise)?"Live squat coach":"Live push-up coach",23));root.addView(text("Side view · one person · whole body in frame",13));
  FrameLayout camera=new FrameLayout(this);root.addView(camera,new LinearLayout.LayoutParams(-1,0,1));preview=new PreviewView(this);preview.setImplementationMode(PreviewView.ImplementationMode.COMPATIBLE);preview.setScaleType(PreviewView.ScaleType.FIT_CENTER);camera.addView(preview,new FrameLayout.LayoutParams(-1,-1));overlay=new Skeleton();camera.addView(overlay,new FrameLayout.LayoutParams(-1,-1));
  totals=text("Correct 0    Flagged 0",24);root.addView(totals);angles=text("Waiting for visible joints",13);root.addView(angles);hint=text("Camera is preparing…",16);root.addView(hint);status=text("Landmark-based estimate · frames stay on your phone",12);root.addView(status);
  LinearLayout controls=new LinearLayout(this);root.addView(controls);startButton=button("Start",()->{if(running)pause();else{counter.pause();running=true;activeSince=SystemClock.elapsedRealtime();startButton.setText("Pause");}render();});controls.addView(startButton,new LinearLayout.LayoutParams(0,dp(54),1));
  controls.addView(button("Flip",()->{pause();front=!front;overlay.points=null;connectCamera();}),new LinearLayout.LayoutParams(0,dp(54),1));muteButton=button("Sound on",()->{sound=!sound;muteButton.setText(sound?"Sound on":"Muted");});controls.addView(muteButton,new LinearLayout.LayoutParams(0,dp(54),1));
  controls.addView(button("Test sounds",()->{if(tones==null)return;tones.startTone(ToneGenerator.TONE_PROP_ACK,160);main.postDelayed(()->{if(!closed&&tones!=null)tones.startTone(ToneGenerator.TONE_PROP_NACK,260);},400);}),new LinearLayout.LayoutParams(0,dp(54),1));
  root.addView(button("Finish and review",()->finishWorkout()));
 }
 private void connectCamera(){ListenableFuture<ProcessCameraProvider> future=ProcessCameraProvider.getInstance(this);future.addListener(()->{try{if(closed)return;provider=future.get();provider.unbindAll();CameraSelector selector=front?CameraSelector.DEFAULT_FRONT_CAMERA:CameraSelector.DEFAULT_BACK_CAMERA;if(!provider.hasCamera(selector)){front=!front;selector=front?CameraSelector.DEFAULT_FRONT_CAMERA:CameraSelector.DEFAULT_BACK_CAMERA;if(!provider.hasCamera(selector)){hint.setText("No camera available on this device.");return;}}
   Preview p=new Preview.Builder().setTargetResolution(new Size(640,480)).build();p.setSurfaceProvider(preview.getSurfaceProvider());ImageAnalysis images=new ImageAnalysis.Builder().setTargetResolution(new Size(640,480)).setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST).build();images.setAnalyzer(analyzer,this::analyze);provider.bindToLifecycle(this,selector,p,images);hint.setText("Step back until your whole body is visible, then press Start.");
  }catch(Exception e){hint.setText("Camera unavailable. Close other camera apps and try again.");}},ContextCompat.getMainExecutor(this));}
 @androidx.camera.core.ExperimentalGetImage private void analyze(ImageProxy frame){
  long now=SystemClock.elapsedRealtime();if(closed||now-lastFrame<80||!processing.compareAndSet(false,true)){frame.close();return;}lastFrame=now;
  android.media.Image media=frame.getImage();if(media==null){processing.set(false);frame.close();return;}
  int rotation=frame.getImageInfo().getRotationDegrees();int width=(rotation==90||rotation==270)?frame.getHeight():frame.getWidth(),height=(rotation==90||rotation==270)?frame.getWidth():frame.getHeight();
  try{detector.process(InputImage.fromMediaImage(media,rotation)).addOnSuccessListener(ContextCompat.getMainExecutor(this),pose->{
   if(closed||isFinishing())return;PoseRepCounter.Point[] points=new PoseRepCounter.Point[33];for(PoseLandmark mark:pose.getAllPoseLandmarks())points[mark.getLandmarkType()]=new PoseRepCounter.Point(mark.getPosition().x,mark.getPosition().y,(mark.getPosition().x>=0&&mark.getPosition().x<=width&&mark.getPosition().y>=0&&mark.getPosition().y<=height)?mark.getInFrameLikelihood():0);
   if(running){counter.update(points,SystemClock.elapsedRealtime());if(counter.event!=PoseRepCounter.NONE){feedbackUntil=SystemClock.elapsedRealtime()+900;if(sound&&tones!=null)tones.startTone(counter.event==PoseRepCounter.GOOD?ToneGenerator.TONE_PROP_ACK:ToneGenerator.TONE_PROP_NACK,counter.event==PoseRepCounter.GOOD?160:260);}}
   overlay.update(points,width,height,front,running&&counter.formRejected);render();
  }).addOnFailureListener(e->{if(!closed)hint.setText("Pose detection unavailable. Retry the camera session.");}).addOnCompleteListener(task->{frame.close();processing.set(false);});}catch(Exception e){frame.close();processing.set(false);}
 }
 private void render(){if(totals==null)return;long seconds=(elapsed+(running?SystemClock.elapsedRealtime()-activeSince:0))/1000;totals.setText(String.format(Locale.US,"Correct %d    Flagged %d    %02d:%02d",counter.correct,counter.incorrect,seconds/60,seconds%60));angles.setText(Double.isNaN(counter.angle)?"Keep the required joints visible":String.format(Locale.US,"%s angle %.0f° · %s","squat".equals(exercise)?"Knee":"Elbow",counter.angle,counter.phase));if(running)hint.setText(counter.feedback);else if(counter.correct+counter.incorrect>0)hint.setText("Paused - press Start to resume. Unfinished attempts are not counted.");}
 private void pause(){if(running){elapsed+=SystemClock.elapsedRealtime()-activeSince;running=false;}if(counter!=null)counter.pause();if(startButton!=null)startButton.setText("Start");}
 private void finishWorkout(){pause();Intent data=new Intent().putExtra("correct",counter.correct).putExtra("incorrect",counter.incorrect).putExtra("duration",elapsed).putExtra("frames",counter.visibleFrames);setResult(RESULT_OK,data);finish();}
 @Override public void onBackPressed(){finishWorkout();}
 @Override protected void onPause(){super.onPause();pause();}
 @Override protected void onDestroy(){closed=true;main.removeCallbacks(clock);if(provider!=null)provider.unbindAll();if(detector!=null)detector.close();analyzer.shutdown();if(tones!=null)tones.release();super.onDestroy();}
 @Override public void onRequestPermissionsResult(int request,String[] permissions,int[] results){super.onRequestPermissionsResult(request,permissions,results);if(request==41&&results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED)connectCamera();else{hint.setText("Camera permission is needed. Enable it in Android app settings.");startButton.setEnabled(false);}}
 private final class Skeleton extends View {
  private PoseRepCounter.Point[] points;private int imageWidth,imageHeight;private boolean mirrored,bad;private final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);
  private final int[][] edges={{11,12},{11,13},{13,15},{12,14},{14,16},{11,23},{12,24},{23,24},{23,25},{25,27},{24,26},{26,28},{27,29},{29,31},{27,31},{28,30},{30,32},{28,32},{15,17},{15,19},{15,21},{16,18},{16,20},{16,22}};
  Skeleton(){super(PoseCoachActivity.this);setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);}
  void update(PoseRepCounter.Point[] value,int width,int height,boolean mirror,boolean error){points=value;imageWidth=width;imageHeight=height;mirrored=mirror;bad=error;invalidate();}
  @Override protected void onDraw(Canvas c){super.onDraw(c);if(points==null||imageWidth==0)return;float scale=Math.min(getWidth()/(float)imageWidth,getHeight()/(float)imageHeight),ox=(getWidth()-imageWidth*scale)/2,oy=(getHeight()-imageHeight*scale)/2;paint.setColor(bad?Color.rgb(255,113,105):Color.rgb(99,245,188));paint.setStrokeWidth(dp(3));
   for(int[] edge:edges){PoseRepCounter.Point a=points[edge[0]],b=points[edge[1]];if(drawable(a)&&drawable(b))c.drawLine(x(a,scale,ox),y(a,scale,oy),x(b,scale,ox),y(b,scale,oy),paint);}
   for(PoseRepCounter.Point p:points)if(drawable(p))c.drawCircle(x(p,scale,ox),y(p,scale,oy),dp(4),paint);
  }
  private boolean drawable(PoseRepCounter.Point p){return p!=null&&p.confidence>=.45&&p.x>=0&&p.x<=imageWidth&&p.y>=0&&p.y<=imageHeight;}
  private float x(PoseRepCounter.Point p,float scale,float ox){return ox+(float)(mirrored?imageWidth-p.x:p.x)*scale;}private float y(PoseRepCounter.Point p,float scale,float oy){return oy+(float)p.y*scale;}
 }
}
