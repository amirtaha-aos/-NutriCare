package com.nutricare;
import android.graphics.Bitmap;import android.graphics.BitmapFactory;
import androidx.test.ext.junit.runners.AndroidJUnit4;import androidx.test.platform.app.InstrumentationRegistry;
import com.google.android.gms.tasks.Tasks;import com.google.mlkit.vision.common.InputImage;import com.google.mlkit.vision.pose.*;import com.google.mlkit.vision.pose.accurate.AccuratePoseDetectorOptions;
import com.nutricare.pose.PoseRepCounter;import org.junit.Test;import org.junit.runner.RunWith;import static org.junit.Assert.*;import java.util.concurrent.TimeUnit;
@RunWith(AndroidJUnit4.class)
public class PoseDetectorSmokeTest {
 @Test public void bundledModelDetectsRealImageAndStaticPoseNeverCounts() throws Exception {
  Bitmap image=BitmapFactory.decodeStream(InstrumentationRegistry.getInstrumentation().getContext().getAssets().open("qa-pose.jpg"));assertNotNull(image);
  PoseDetector detector=PoseDetection.getClient(new AccuratePoseDetectorOptions.Builder().setDetectorMode(AccuratePoseDetectorOptions.STREAM_MODE).build());
  try{PoseRepCounter counter=new PoseRepCounter("squat");
   for(int f=0;f<3;f++){
    Pose pose=Tasks.await(detector.process(InputImage.fromBitmap(image,0)),45,TimeUnit.SECONDS);assertEquals(33,pose.getAllPoseLandmarks().size());
    assertTrue(pose.getPoseLandmark(PoseLandmark.LEFT_KNEE).getInFrameLikelihood()>.5);
    PoseRepCounter.Point[] points=new PoseRepCounter.Point[33];for(PoseLandmark p:pose.getAllPoseLandmarks())points[p.getLandmarkType()]=new PoseRepCounter.Point(p.getPosition().x,p.getPosition().y,p.getInFrameLikelihood());
    for(int i=0;i<20;i++)counter.update(points,f*2000+i*100);
   }
   assertEquals(0,counter.correct);assertEquals(0,counter.incorrect);
  }finally{detector.close();image.recycle();}
 }
}
