import com.nutricare.pose.PoseRepCounter;
import com.nutricare.pose.PoseRepCounter.Point;
public class PoseRepCounterTest {
 static int checks=0;static long clock;static int goodEvents,badEvents;
 static void require(boolean value,String label){if(!value)throw new AssertionError(label);checks++;}
 static Point[] frame(boolean squat,double angle,boolean bad){Point[] p=new Point[33];for(int i=0;i<33;i++)p[i]=new Point(0,0,.1);
  if(squat){double hipX=300+200*Math.sin(Math.toRadians(angle)),hipY=400+200*Math.cos(Math.toRadians(angle));p[23]=new Point(hipX,hipY,.99);p[25]=new Point(300,400,.99);p[27]=new Point(300,600,.99);p[11]=new Point(hipX+(bad?600:0),hipY-(bad?100:200),.99);}
  else{p[11]=new Point(100,200,.99);p[13]=new Point(200,300,.99);double a=Math.toRadians(angle),ux=-100,uy=-100;p[15]=new Point(200+ux*Math.cos(a)-uy*Math.sin(a),300+ux*Math.sin(a)+uy*Math.cos(a),.99);p[23]=new Point(400,bad?400:200,.99);p[25]=new Point(600,200,.99);p[27]=new Point(800,200,.99);}
  return p;
 }
 static void feed(PoseRepCounter c,boolean squat,double angle,int frames,boolean bad){for(int i=0;i<frames;i++){clock+=100;c.update(frame(squat,angle,bad),clock);if(c.event==1)goodEvents++;if(c.event==2)badEvents++;}}
 static void cycle(PoseRepCounter c,boolean squat,boolean bad,boolean shallow){feed(c,squat,180,7,false);feed(c,squat,140,3,bad);feed(c,squat,shallow?130:85,6,bad);feed(c,squat,140,3,bad);feed(c,squat,180,8,false);}
 public static void main(String[] args){
  for(boolean squat:new boolean[]{true,false}){
   clock=goodEvents=badEvents=0;PoseRepCounter c=new PoseRepCounter(squat?"squat":"pushup");
   cycle(c,squat,false,false);require(c.correct==1&&c.incorrect==0,"one correct cycle "+squat);require(goodEvents==1&&badEvents==0,"one confirmation event");
   feed(c,squat,180,25,false);require(c.correct==1,"holding never adds a rep");
   cycle(c,squat,false,true);require(c.correct==1&&c.incorrect==1,"shallow attempt flagged");require(badEvents==1,"one shallow error tone event");
   cycle(c,squat,true,false);require(c.correct==1&&c.incorrect==2,"misaligned attempt flagged");require(badEvents==2,"bad form beeps once per attempt");
   feed(c,squat,180,7,false);feed(c,squat,85,5,false);c.update(null,clock+=100);feed(c,squat,180,10,false);require(c.correct==1&&c.incorrect==2,"lost tracking cancels incomplete attempt");
   feed(c,squat,85,5,false);c.pause();feed(c,squat,180,10,false);require(c.correct==1,"pause never completes a rep");
   cycle(c,squat,false,false);require(c.correct==2,"tracking recovers for a new valid cycle");
   for(int i=0;i<40;i++){clock+=100;Point[] low=frame(squat,i%2==0?180:85,false);for(int j=0;j<33;j++)low[j]=new Point(low[j].x,low[j].y,.1);c.update(low,clock);}require(c.correct==2,"low confidence cannot count");
   c.update(frame(squat,85,false),clock-100);require(c.correct==2,"out of order frame ignored");
  }
  require(Math.abs(PoseRepCounter.angle(new Point(0,0,1),new Point(0,1,1),new Point(1,1,1))-90)<.0001,"angle calculation");
  System.out.println("PASS: "+checks+" native pose counter checks (squat and push-up, valid, shallow, bad form, loss, pause, recovery, confidence, event counts).");
 }
}
