package com.nutricare.pose;

/** Deterministic temporal rules over image-space landmarks, independent of the detector/UI. */
public final class PoseRepCounter {
 public static final int NONE=0,GOOD=1,BAD=2;
 public static final class Point {public final double x,y,confidence;public Point(double x,double y,double confidence){this.x=x;this.y=y;this.confidence=confidence;}}
 public int correct,incorrect,event,visibleFrames; public boolean formRejected; public double angle=Double.NaN;
 public String feedback="Stand sideways with your whole body visible",phase="Find starting position";
 private final boolean squat;private int side=-1;private boolean armed,attempt,deep,failed,warned;
 private long last=-1,readySince=-1,deepSince=-1,upSince=-1,badSince=-1,started;
 private String reason="";
 public PoseRepCounter(String type){if(!type.equals("squat")&&!type.equals("pushup"))throw new IllegalArgumentException("Unsupported exercise");squat=type.equals("squat");}
 public void pause(){resetCycle();last=-1;phase="Paused";event=NONE;}
 private void resetCycle(){formRejected=false;armed=false;attempt=false;deep=false;failed=false;warned=false;side=-1;readySince=deepSince=upSince=badSince=-1;angle=Double.NaN;}
 private static boolean finite(double value){return !Double.isNaN(value)&&!Double.isInfinite(value);}
 private static boolean valid(Point p){return p!=null&&finite(p.x)&&finite(p.y)&&p.confidence>=.65;}
 public static double angle(Point a,Point b,Point c){double ux=a.x-b.x,uy=a.y-b.y,vx=c.x-b.x,vy=c.y-b.y;double den=Math.hypot(ux,uy)*Math.hypot(vx,vy);if(den<1e-8)return Double.NaN;return Math.toDegrees(Math.acos(Math.max(-1,Math.min(1,(ux*vx+uy*vy)/den))));}
 private int[] ids(int side){return squat?new int[]{11+side,23+side,25+side,27+side}:new int[]{11+side,13+side,15+side,23+side,25+side,27+side};}
 private double quality(Point[] p,int side){double q=1;for(int id:ids(side)){if(id>=p.length||!valid(p[id]))return 0;q=Math.min(q,p[id].confidence);}return q;}
 private void lost(String message){resetCycle();feedback=message;phase="Tracking paused";}
 public void update(Point[] p,long ms){
  event=NONE;if(ms<=last)return;if(last>=0&&ms-last>1200)resetCycle();last=ms;
  if(p==null||p.length<33){lost("Whole body not visible - step back");return;}
  if(!attempt){side=quality(p,0)>=quality(p,1)?0:1;}
  if(side<0||quality(p,side)==0){lost("Whole body not visible - step back");return;}
  Point sh=p[11+side],hip=p[23+side],knee=p[25+side],ankle=p[27+side];
  double torso=Math.hypot(sh.x-hip.x,sh.y-hip.y);
  if(torso<1e-6){lost("Move into the camera frame");return;}
  if(valid(p[11])&&valid(p[12])&&Math.hypot(p[11].x-p[12].x,p[11].y-p[12].y)>torso*.95){lost("Turn sideways to the camera");return;}
  if(squat&&hip.y>=ankle.y){lost("Stand upright for a squat");return;}
  if(!squat&&Math.abs(sh.y-ankle.y)>Math.abs(sh.x-ankle.x)){lost("Use a side view in the push-up position");return;}
  double raw=squat?angle(hip,knee,ankle):angle(sh,p[13+side],p[15+side]);
  if(!finite(raw)){lost("Joint positions are unclear");return;}
  visibleFrames++;angle=Double.isNaN(angle)?raw:angle*.5+raw*.5;
  boolean top=angle>160,bottom=angle<(squat?105:100);
  if(!armed){
   phase="Find starting position";feedback=squat?"Stand straight and hold briefly":"Straight arms and body - hold briefly";
   if(top){if(readySince<0)readySince=ms;if(ms-readySince>=250){armed=true;phase="Ready";feedback="Ready - lower with control";}}
   else readySince=-1;return;
  }
  if(!attempt){phase="Ready";if(angle>=148)return;attempt=true;formRejected=false;started=ms;deep=false;failed=false;warned=false;reason="";badSince=-1;}
  phase=deep?"Return to start":"Lowering";
  String problem="";
  if(squat){double lean=Math.toDegrees(Math.atan2(Math.abs(sh.x-hip.x),Math.abs(sh.y-hip.y)));if(lean>65)problem="Keep your chest lifted";}
  else {if(angle(sh,hip,ankle)<155)problem="Keep shoulders, hips and ankles aligned";else if(angle(hip,knee,ankle)<150)problem="Keep your legs straight";}
  if(!problem.isEmpty()){
   if(badSince<0)badSince=ms;
   if(ms-badSince>=180){failed=true;formRejected=true;reason=problem;if(!warned){event=BAD;warned=true;}}
  }else badSince=-1;
  if(bottom){if(deepSince<0)deepSince=ms;if(ms-deepSince>=150){deep=true;phase="Depth reached";}}else deepSince=-1;
  feedback=failed?reason:deep?"Return to the starting position":"Lower further with control";
  if(ms-started>20000){lost("Attempt timed out - return to the start");return;}
  if(top){
   if(upSince<0)upSince=ms;
   if(ms-upSince>=150){boolean good=deep&&!failed&&ms-started>=650;
    if(good){correct++;event=GOOD;feedback="Good repetition";}
    else{incorrect++;formRejected=true;if(!warned)event=BAD;feedback=failed?reason:!deep?"Not counted as correct: go lower":"Not counted as correct: slow down";}
    attempt=false;deep=false;failed=false;warned=false;upSince=deepSince=badSince=-1;phase="Ready";
   }
  }else upSince=-1;
 }
}
