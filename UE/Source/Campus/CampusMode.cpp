#include "CampusMode.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/PointLightComponent.h"
#include "Engine/Canvas.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "Engine/Engine.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "PhysicsEngine/PhysicsHandleComponent.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Serialization/JsonSerializer.h"
#include "Misc/FileHelper.h"
#include "UnrealClient.h"
#include "Scalability.h"

ACampusMode::ACampusMode(){
 DefaultPawnClass=ACampusWalker::StaticClass();
 HUDClass=ACampusHUD::StaticClass();
 PrimaryActorTick.bCanEverTick=true;
 Hand=CreateDefaultSubobject<UPhysicsHandleComponent>(TEXT("Grip"));
}

UStaticMeshComponent* ACampusMode::SpawnBox(FVector Centre,FVector Size,FColor Tint,FName Kind,double Yaw,bool Movable){
 const bool Glass=Kind=="glass", Metal=Kind=="metal", Tile=Kind=="stone";
 const uint64 Key=uint64(Tint.ToPackedARGB()) | (uint64(Glass?1:Metal?2:Tile?3:0)<<32);
 const FTransform Pose(FRotator(0,Yaw,0),Centre,Size/100.);
 if(!Movable){
  if(auto* Batch=Groups.FindRef(Key)){ Batch->AddInstance(Pose,true); return Batch; }
 }
 auto* Mat=Palette.FindRef(Key);
 if(!Mat){
  Mat=UMaterialInstanceDynamic::Create(Glass?Glazing.Get():Surface.Get(),Campus);
  if(Mat){
   const auto Color=FLinearColor::FromSRGBColor(Tint);
   Mat->SetVectorParameterValue("Tint",Color);
   Mat->SetScalarParameterValue("Rough",Glass?.085f:Metal?.32f:.73f);
   Mat->SetScalarParameterValue("Metal",Glass?.18f:Metal?.52f:0.f);
   Mat->SetScalarParameterValue("Tile",Tile?1.f:0.f);
   Palette.Add(Key,Mat);
  }
 }
 UStaticMeshComponent* Box=nullptr;
 if(Movable){
  Box=NewObject<UStaticMeshComponent>(Campus);
  Box->SetWorldTransform(Pose);
 }else{
  auto* Batch=NewObject<UInstancedStaticMeshComponent>(Campus);
  Groups.Add(Key,Batch);
  Box=Batch;
 }
 Box->SetMobility(Movable?EComponentMobility::Movable:EComponentMobility::Static);
 Box->SetStaticMesh(Cube);
 Box->SetMaterial(0,Mat);
 Box->SetCollisionProfileName(Movable?TEXT("BlockAllDynamic"):TEXT("BlockAll"));
 Box->SetGenerateOverlapEvents(false);
 Box->SetCastShadow(!Glass);
 Box->RegisterComponent();
 if(!Movable) Groups[Key]->AddInstance(Pose,true);
 return Box;
}

void ACampusMode::AddPart(FName Id,FName Kind,FVector Centre,FVector Dim,FColor Color,double Yaw,bool Interactive){
 auto* Box=SpawnBox(Centre,Dim,Color,Kind,Yaw,Interactive);
 if(!Interactive)return;
 Box->ComponentTags={Kind,Id};
 if(Kind=="wood"){
  Furniture.Add(Box,Box->GetComponentTransform());
 }else{
  Targets.Add(Box);
  if(Id=="south/F2/C0R0")Probe=Box;
 }
}

void ACampusMode::SetTier(int32 Index){
 Quality=FMath::Clamp(Index,0,2);
 Scalability::FQualityLevels Levels;
 Levels.SetFromSingleQualityLevel(Quality+1);
 Scalability::SetQualityLevels(Levels);
}

void ACampusMode::BeginPlay(){
 Super::BeginPlay();
 Test=FParse::Param(FCommandLine::Get(),TEXT("CampusTest"));
 Shot=FParse::Param(FCommandLine::Get(),TEXT("CampusShot"));
 SetTier(1);
 Campus=GetWorld()->SpawnActor<AActor>();
 Cube=LoadObject<UStaticMesh>(nullptr,TEXT("/Engine/BasicShapes/Cube.Cube"));
 Surface=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/M_Campus.M_Campus"));
 Glazing=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/M_Glass.M_Glass"));
 FString Json;
 TSharedPtr<FJsonObject> Doc;
 if(!Cube||!Surface||!Glazing||!FFileHelper::LoadFileToString(Json,*(FPaths::ProjectContentDir()/TEXT("Data/Jiezi.json"))) ||
    !FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Json),Doc)||!Doc||Doc->GetIntegerField(TEXT("schema"))!=1){
  UE_LOG(LogTemp,Error,TEXT("JIEZI missing assets or invalid component manifest"));
  FPlatformMisc::RequestExitWithStatus(false,2);
  return;
 }
 for(auto& V:Doc->GetArrayField(TEXT("parts"))){
  auto Part=V->AsObject();
  const auto& P=Part->GetArrayField(TEXT("p"));
  const auto& S=Part->GetArrayField(TEXT("s"));
  const double X=P[0]->AsNumber(),Y=P[1]->AsNumber(),Z=P[2]->AsNumber();
  const FVector Pos=FVector(-(Z+43),X+30,Y)*100.;
  const FVector Dim=FVector(S[2]->AsNumber(),S[0]->AsNumber(),S[1]->AsNumber())*100.;
  const FString Id=Part->GetStringField(TEXT("id"));
  const FName Kind(*Part->GetStringField(TEXT("kind")));
  // Replace the two solid entrance masses and the closed double doors with a playable interior.
  if(X==-30 && Dim.Y==1300 && Dim.X>1500)continue;
  if(X>-34.7&&X<-29.45&&Z>-36.62&&Z<-36.28&&Y<3.6)continue;
  const bool Pane=Id.StartsWith(TEXT("south/"))&&Kind=="glass";
  const uint32 C=uint32(Part->GetNumberField(TEXT("c")));
  AddPart(*Id,Kind,Pos,Dim,FColor(C>>16,C>>8,C,255),-FMath::RadiansToDegrees(Part->GetNumberField(TEXT("yaw"))),Pane);
 }
 const FColor Wall(192,192,182),Stone(162,153,140),Al(86,103,112),Blue(70,155,184);
 auto Solid=[&](FVector At,FVector Size,FColor Tint,FName Kind="stone"){SpawnBox(At,Size,Tint,Kind,0,false);};
 // Read the vertical name in narrow gold relief strips on the south wall.
 FString SignJson;
 TArray<TSharedPtr<FJsonValue>> Rows;
 if(FFileHelper::LoadFileToString(SignJson,*(FPaths::ProjectContentDir()/TEXT("Data/Sign.json"))) &&
    FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(SignJson),Rows)){
  for(auto& Row:Rows){
   const auto& Run=Row->AsArray();
   double A=Run[1]->AsNumber(), B=Run[2]->AsNumber();
   Solid({-1185,439+(A+B-112)*.84,1440+(168-Run[0]->AsNumber())*2.35},
         {11,(B-A)*1.68,2.35},FColor(255,203,85),"metal");
  }
 }
 Solid({0,0,-26},{22000,27000,50},Stone);
 Solid({130,0,24},{1530,1290,50},FColor(166,159,146));
 Solid({885,0,965},{18,1300,1930},Wall);
 for(int Sign:{-1,1}){
  Solid({130,Sign*640.,960},{1500,18,1920},Wall);
  Solid({-887,Sign*640.,1155},{535,18,1520},Wall);
 }
 for(int i=0;i<=4;i++){
  Solid({-125,0,395+i*382.},{2010,1280,26},Wall);
 }
 Solid({-644,-558,212},{20,165,326},Wall);
 Solid({-644,342,212},{20,595,326},Wall);
 Solid({-644,-210,360},{20,510,46},Wall);
 for(double Y:{-475.,45.})Solid({-654,Y,195},{25,10,292},Al,"metal");
 Solid({-654,-215,339},{25,530,10},Al,"metal");
 // Foyer glazing on the right and a walk-through opening on the left.
 for(int i=0;i<6;i++){
  double Y=-66+i*126.;
  AddPart(*FString::Printf(TEXT("hall/%d"),i),"glass",{-287,Y,194},{4,121,278},Blue,0,true);
  Solid({-287,Y-63,194},{9,5,290},Al,"metal");
 }
 Solid({-287,250,357},{16,765,48},Wall);
 Solid({-287,250,53},{14,765,8},Al,"metal");
 for(int j=0;j<5;j++)for(int i=0;i<9;i++)
  AddPart(*FString::Printf(TEXT("tile/%d/%d"),i,j),"stone",{500,-356+i*89.,79+j*60.},{18,88.7,59.7},Wall,0,true);
 Solid({867,0,200},{12,640,146},FColor(30,66,62),"paint");
 Solid({852,0,126},{32,660,6},Al,"metal");
 for(int i=0;i<3;i++)for(int j=0;j<3;j++){
  const double X=-106+i*187.,Y=-332+j*326.;
  Solid({X,Y,122},{64,148,6},FColor(184,134,83),"paint");
  for(int Side:{-1,1})Solid({X,Y+Side*60.,84},{46,6,70},Al,"metal");
  AddPart(*FString::Printf(TEXT("prop/%d/%d"),i,j),"wood",{X,Y,142},{30,38,32},FColor(173,101+j*20,52),0,true);
  Solid({X-68,Y,91},{40,46,6},Al,"metal");
  Solid({X-86,Y,111},{5,46,42},Al,"metal");
  Solid({X-68,Y,68},{34,35,38},FColor(111,108,95),"paint");
 }
 auto* Sky=NewObject<USkyAtmosphereComponent>(Campus);
 Sky->RegisterComponent();
 auto* Sun=NewObject<UDirectionalLightComponent>(Campus);
 Sun->SetMobility(EComponentMobility::Movable);
 Sun->SetWorldRotation(FRotator(-35,32,0));
 Sun->SetAtmosphereSunLight(true);
 Sun->SetIntensity(5.f);
 Sun->SetLightColor(FLinearColor(1,.91f,.8f));
 Sun->RegisterComponent();
 auto* Fill=NewObject<USkyLightComponent>(Campus);
 Fill->SetMobility(EComponentMobility::Movable);
 Fill->SetIntensity(2.2f);
 Fill->RegisterComponent();
 Fill->RecaptureSky();
 for(double X:{-1030.,-468.,0.,403.})for(double Y:{-290.,290.}){
  Solid({X,Y,373},{36,168,5},FColor(245,240,219),"paint");
  auto* Lamp=NewObject<UPointLightComponent>(Campus);
  Lamp->SetMobility(EComponentMobility::Movable);
  Lamp->SetWorldLocation({X,Y,335});
  Lamp->SetIntensity(5300.f);
  Lamp->SetAttenuationRadius(630);
  Lamp->SetCastShadows(false);
  Lamp->RegisterComponent();
 }
 Start=LastWalk=LastPlay=FVector(-2680,420,108);
 UE_LOG(LogTemp,Display,TEXT("JIEZI READY targets=%d props=%d groups=%d"),Targets.Num(),Furniture.Num(),Groups.Num());
}

static void Reveal(UStaticMeshComponent* Part,bool On){
 Part->SetVisibility(On);
 Part->SetCollisionEnabled(On?ECollisionEnabled::QueryAndPhysics:ECollisionEnabled::NoCollision);
}

void ACampusMode::Switch(bool Active){
 if(Sandbox==Active)return;
 Hand->ReleaseComponent();
 auto* PC=GetWorld()->GetFirstPlayerController();
 APawn* Pawn=PC?PC->GetPawn():nullptr;
 if(Pawn){
  (Active?LastWalk:LastPlay)=Pawn->GetActorLocation();
  if(Active && HitCount==0 && Loose.IsEmpty())LastPlay=LastWalk;
  Pawn->SetActorLocation(Active?LastPlay:LastWalk,false,nullptr,ETeleportType::TeleportPhysics);
 }
 Sandbox=Active;
 for(auto* Box:Broken)Reveal(Box,!Active);
 if(Active){
  for(auto& It:Furniture)if(!Loose.Contains(It.Key)){
   Loose.Add(It.Key);Speeds.Add(FVector::ZeroVector);Spins.Add(FVector::ZeroVector);
  }
 }
 for(int32 I=0;I<Loose.Num();I++){
  auto* Box=Loose[I];
  const auto* Home=Furniture.Find(Box);
  if(!Active){
   Speeds[I]=Box->GetPhysicsLinearVelocity();
   Spins[I]=Box->GetPhysicsAngularVelocityInDegrees();
   InitialPoses.Add(Box,Box->GetComponentTransform());
   Box->SetSimulatePhysics(false);
   if(Home)Box->SetWorldTransform(*Home);
   else Reveal(Box,false);
  }else{
   Reveal(Box,true);
   if(auto* Pose=InitialPoses.Find(Box))Box->SetWorldTransform(*Pose);
   Box->SetSimulatePhysics(true);
   Box->SetPhysicsLinearVelocity(Speeds[I]);
   Box->SetPhysicsAngularVelocityInDegrees(Spins[I]);
  }
 }
}

void ACampusMode::ResetScene(){
 const bool Active=Sandbox;
 Switch(false);
 for(auto* Box:Loose)if(!Furniture.Contains(Box))Box->DestroyComponent();
 Loose.Reset();Broken.Reset();Speeds.Reset();Spins.Reset();InitialPoses.Reset();
 HitCount=0;
 Switch(Active);
}

void ACampusMode::BreakPart(UStaticMeshComponent* Part,FVector Point,FVector Direction){
 if(!Sandbox||!Targets.Contains(Part)||!Part->IsVisible())return;
 const bool Glass=Part->ComponentHasTag("glass");
 const auto D=Part->GetComponentScale()*100.;
 const auto R=Part->GetComponentQuat();
 const int NY=Glass?5:3, NZ=Glass?3:2;
 FRandomStream Rand(731+HitCount++);
 Broken.Add(Part);Reveal(Part,false);
 for(int I=0;I<NY;I++)for(int J=0;J<NZ;J++){
  const FVector Cell(D.X,D.Y/NY,D.Z/NZ);
  const FVector C=Part->GetComponentLocation()+R.RotateVector({0,Cell.Y*(I+.5-NY*.5),Cell.Z*(J+.5-NZ*.5)});
  auto* Chip=SpawnBox(C,Cell*.93,Glass?FColor(117,192,216):FColor(167,155,140),Glass?"glass":"stone",Part->GetComponentRotation().Yaw,true);
  Chip->SetCollisionResponseToChannel(ECC_Pawn,ECR_Ignore);
  Chip->SetSimulatePhysics(true);
  Chip->SetMassOverrideInKg(NAME_None,Glass?.5f:4.f);
  Chip->SetPhysicsLinearVelocity(Direction*Rand.FRandRange(140,360)+(C-Point).GetSafeNormal()*115+Rand.VRand()*85);
  Chip->SetPhysicsAngularVelocityInDegrees(Rand.VRand()*Rand.FRandRange(90,420));
  Loose.Add(Chip);Speeds.Add(FVector::ZeroVector);Spins.Add(FVector::ZeroVector);
 }
 const int Limit=Quality==0?72:Quality==1?180:360;
 while(Loose.Num()>Limit+Furniture.Num()){
  const int I=Furniture.Num();
  if(Hand->GetGrabbedComponent()==Loose[I])Hand->ReleaseComponent();
  InitialPoses.Remove(Loose[I]);
  Loose[I]->DestroyComponent();Loose.RemoveAt(I);Speeds.RemoveAt(I);Spins.RemoveAt(I);
 }
}

void ACampusMode::Launch(FVector Direction){
 if(auto* Held=Hand->GetGrabbedComponent()){
  Hand->ReleaseComponent();
  Held->SetPhysicsLinearVelocity(Direction*1450.);
 }
}

void ACampusMode::CheckImpact(){
 // Sweep fast rigid bodies before the next physics step to catch thin panes.
 const double Dt=FMath::Clamp(double(GetWorld()->GetDeltaSeconds())+.008,.016,.06);
 for(auto* Box:Loose){
  const FVector Vel=Box->GetPhysicsLinearVelocity();
  if(Vel.SizeSquared()<FMath::Square(Furniture.Contains(Box)?495.:840.)||Hand->GetGrabbedComponent()==Box)continue;
  const auto At=Box->GetComponentLocation();
  FHitResult Hit;
  FCollisionQueryParams Params;
  Params.AddIgnoredComponent(Box);
  if(GetWorld()->SweepSingleByChannel(Hit,At,At+Vel*Dt,Box->GetComponentQuat(),ECC_Visibility,FCollisionShape::MakeBox(Box->GetComponentScale()*49),Params)){
   auto* Other=Cast<UStaticMeshComponent>(Hit.GetComponent());
   if(Targets.Contains(Other)){
    BreakPart(Other,Hit.ImpactPoint,Vel.GetSafeNormal());
    return;
   }
  }
 }
}

void ACampusMode::Tick(float Dt){
 Super::Tick(Dt);
 auto* PC=GetWorld()->GetFirstPlayerController();
 if(!PC||!PC->GetPawn()||!Campus||Targets.IsEmpty())return;
 APawn* Pawn=PC->GetPawn();
 if(Age==0){
  Pawn->SetActorLocation(Start);
  PC->SetControlRotation(FRotator(17,-10,0));
  PC->SetInputMode(FInputModeGameOnly());
 }
 Age+=Dt;
 if(PC->WasInputKeyJustPressed(EKeys::F6))Switch(!Sandbox);
 if(PC->WasInputKeyJustPressed(EKeys::F7))ResetScene();
 if(PC->WasInputKeyJustPressed(EKeys::F8))SetTier((Quality+1)%3);
 if(PC->WasInputKeyJustPressed(EKeys::Home)||Pawn->GetActorLocation().Z< -350){
  Hand->ReleaseComponent();
  Pawn->SetActorLocation(Start);
  PC->SetControlRotation(FRotator(17,-10,0));
 }
 if(PC->WasInputKeyJustPressed(EKeys::Escape))PC->ConsoleCommand(TEXT("quit"));
 Focus.Empty();
 if(Sandbox){
  FVector Eye;FRotator Look;PC->GetPlayerViewPoint(Eye,Look);
  const auto Dir=Look.Vector();
  FHitResult Hit;
  GetWorld()->LineTraceSingleByChannel(Hit,Eye,Eye+Dir*520,ECC_Visibility,FCollisionQueryParams(NAME_None,false,Pawn));
  auto* Box=Cast<UStaticMeshComponent>(Hit.GetComponent());
  const bool Strike=Targets.Contains(Box);
  const bool Grab=Box&&Box->IsSimulatingPhysics();
  if(Strike)Focus=Box->ComponentHasTag("glass")?TEXT("GLASS"):TEXT("TILE");
  if(Grab)Focus=TEXT("GRAB");
  if(PC->WasInputKeyJustPressed(EKeys::RightMouseButton)&&Grab){
   GripDistance=FMath::Clamp(Hit.Distance,115.f,325.f);
   GripYaw=Box->GetComponentRotation().Yaw-Look.Yaw;
   Hand->GrabComponentAtLocationWithRotation(Box,NAME_None,Box->GetComponentLocation(),Box->GetComponentRotation());
  }
  if(PC->WasInputKeyJustReleased(EKeys::RightMouseButton))Hand->ReleaseComponent();
  if(Hand->GetGrabbedComponent()){
   Focus=TEXT("THROW");
   GripYaw+=(PC->IsInputKeyDown(EKeys::E)-PC->IsInputKeyDown(EKeys::Q))*Dt*110;
   GripDistance=FMath::Clamp(GripDistance+PC->GetInputAnalogKeyState(EKeys::MouseWheelAxis)*15.f,95.f,355.f);
   Hand->SetTargetLocationAndRotation(Eye+Dir*GripDistance,FRotator(0,Look.Yaw+GripYaw,0));
   if(PC->WasInputKeyJustPressed(EKeys::LeftMouseButton))Launch(Dir);
  }else if(Strike&&PC->WasInputKeyJustPressed(EKeys::LeftMouseButton))BreakPart(Box,Hit.ImpactPoint,Dir);
  CheckImpact();
 }
 if(Test||Shot)Verify();
}

void ACampusMode::Verify(){
 if(Age>120){FPlatformMisc::RequestExitWithStatus(false,4);return;}
 if(Shot){
  if(Age>6&&Stage==0){
   FScreenshotRequest::RequestScreenshot(FPaths::ProjectSavedDir()/TEXT("Jiezi.png"),true,false);
   Stage=1;
  }else if(Age>8&&Stage==1&&!FScreenshotRequest::IsScreenshotRequested()){
   FPlatformMisc::RequestExit(false);Stage=2;
  }
  return;
 }
 auto Check=[](bool Ok,const TCHAR* Msg){
  if(!Ok){
   UE_LOG(LogTemp,Error,TEXT("JIEZI FAIL %s"),Msg);
   FPlatformMisc::RequestExitWithStatus(false,3);
  }
  return Ok;
 };
 if(Stage==0&&Age>.3f){
  if(!Check(Probe&&Targets.Num()==115&&Furniture.Num()==9,TEXT("components")))return;
  Switch(true);
  BreakPart(Probe,Probe->GetComponentLocation(),FVector::ForwardVector);
  if(!Check(!Probe->IsVisible()&&Loose.Num()==24&&Loose.Last()->IsSimulatingPhysics(),TEXT("fracture")))return;
  Initial=Loose.Last()->GetComponentLocation();
  ShotTime=Age;Stage=1;
 }else if(Stage==1&&Age-ShotTime>.3){
  const FVector Now=Loose.Last()->GetComponentLocation();
  if(!Check(!Now.Equals(Initial,2),TEXT("motion")))return;
  Switch(false);
  if(!Check(Probe->IsVisible()&&!Loose.Last()->IsVisible()&&Probe->IsCollisionEnabled(),TEXT("walk")))return;
  Switch(true);
  if(!Check(!Probe->IsVisible()&&Loose.Last()->IsVisible()&&Now.Equals(Loose.Last()->GetComponentLocation(),1.),TEXT("resume")))return;
  ResetScene();
  if(!Check(Probe->IsVisible()&&Loose.Num()==9&&Broken.IsEmpty(),TEXT("reset")))return;
  auto* Prop=Loose[1];
  Hand->GrabComponentAtLocationWithRotation(Prop,NAME_None,Prop->GetComponentLocation(),FRotator::ZeroRotator);
  Launch(FVector(-1,.34,.47).GetSafeNormal());
  Stage=2;ShotTime=Age;
 }else if(Stage==2&&Age-ShotTime>.4){
  if(!Check(HitCount>0,TEXT("throw")))return;
  Switch(false);ResetScene();
  UE_LOG(LogTemp,Display,TEXT("JIEZI PASS fracture motion walk resume reset throw"));
  Stage=3;FPlatformMisc::RequestExit(false);
 }
}

ACampusWalker::ACampusWalker(){
 PrimaryActorTick.bCanEverTick=true;
 bUseControllerRotationYaw=true;
 GetCharacterMovement()->MaxWalkSpeed=345;
}
void ACampusWalker::Tick(float Dt){
 Super::Tick(Dt);
 auto* PC=Cast<APlayerController>(GetController());
 if(!PC)return;
 float X=0,Y=0;
 PC->GetInputMouseDelta(X,Y);
 auto R=PC->GetControlRotation().GetNormalized();
 R.Yaw+=X*.16f;R.Pitch=FMath::Clamp(R.Pitch+Y*.16,-84.,84.);
 PC->SetControlRotation(R);
 const FRotator Heading(0,R.Yaw,0);
 AddMovementInput(Heading.Vector(),PC->IsInputKeyDown(EKeys::W)-PC->IsInputKeyDown(EKeys::S));
 AddMovementInput(FRotationMatrix(Heading).GetUnitAxis(EAxis::Y),PC->IsInputKeyDown(EKeys::D)-PC->IsInputKeyDown(EKeys::A));
 if(PC->WasInputKeyJustPressed(EKeys::SpaceBar))Jump();
 if(PC->WasInputKeyJustReleased(EKeys::SpaceBar))StopJumping();
}

void ACampusHUD::DrawHUD(){
 Super::DrawHUD();
 auto* Mode=GetWorld()->GetAuthGameMode<ACampusMode>();
 if(!Mode||!Canvas)return;
 const float X=Canvas->SizeX*.5f,Y=Canvas->SizeY*.5f;
 const FLinearColor Ink=Mode->Focus.IsEmpty()?FLinearColor::White:FLinearColor(.4f,1.f,.7f);
 DrawRect(FLinearColor(.008f,.022f,.03f,.8f),18,18,482,Mode->Sandbox?83:60);
 DrawRect(Mode->Sandbox?FLinearColor(1,.45f,.1f):FLinearColor(.2f,.86f,.72f),18,18,4,Mode->Sandbox?83:60);
 const TCHAR* Tier=Mode->Quality==0?TEXT("Performance"):Mode->Quality==1?TEXT("Balanced"):TEXT("Ultra");
 DrawText(FString::Printf(TEXT("JIEZI    /    %s      F8  %s"),Mode->Sandbox?TEXT("SANDBOX"):TEXT("WALK"),Tier),FLinearColor::White,33,26,nullptr,1.25);
 DrawText(TEXT("WASD  Move     F6  Mode     F7  Reset     Home  Return"),FLinearColor::White,33,51);
 if(Mode->Sandbox){
  DrawText(TEXT("LMB  Hit / Throw    Hold RMB  Grab    Q/E  Rotate    Wheel  Reach"),FLinearColor::White,33,75);
  DrawRect(Ink,X-7,Y-1,14,2);DrawRect(Ink,X-1,Y-7,2,14);
  DrawText(Mode->Focus,Ink,X+14,Y-8);
 }
}
