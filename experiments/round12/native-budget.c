/* Native QuickJS 2021-03-27 probe. Local callback counts, not a hosted certification.
 * Inputs are generated game-simulator observations only. No network or credentials. */
#include "quickjs.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <time.h>

typedef struct { unsigned count, limit; } Budget;
static int interrupt(JSRuntime *rt, void *opaque) {
    (void)rt; Budget *b=opaque; return ++b->count >= b->limit;
}
static double cpu_ms(void) { struct timespec t; clock_gettime(CLOCK_THREAD_CPUTIME_ID,&t); return t.tv_sec*1000.0+t.tv_nsec/1e6; }
static void fail(JSContext *c,const char *what){
    JSValue e=JS_GetException(c);const char *s=JS_ToCString(c,e);fprintf(stderr,"%s: %s\n",what,s?s:"unknown");if(s)JS_FreeCString(c,s);JS_FreeValue(c,e);exit(2);
}
static char *readfile(const char *path,size_t *size){FILE *f=fopen(path,"rb");if(!f){perror(path);exit(1);}fseek(f,0,SEEK_END);long n=ftell(f);if(n<0)exit(1);rewind(f);char *s=malloc((size_t)n+1);if(!s||fread(s,1,(size_t)n,f)!=(size_t)n)exit(1);fclose(f);s[n]=0;*size=(size_t)n;return s;}
static JSValue property(JSContext *ctx,JSValueConst o,const char *key){JSValue v=JS_GetPropertyStr(ctx,o,key);if(JS_IsException(v))fail(ctx,key);return v;}
static void equal_json(JSContext *ctx,JSValueConst a,JSValueConst b){
    JSValue x=JS_JSONStringify(ctx,a,JS_UNDEFINED,JS_UNDEFINED),y=JS_JSONStringify(ctx,b,JS_UNDEFINED,JS_UNDEFINED);
    if(JS_IsException(x)||JS_IsException(y))fail(ctx,"serialize");const char *xs=JS_ToCString(ctx,x),*ys=JS_ToCString(ctx,y);
    if(!xs||!ys||strcmp(xs,ys)){fprintf(stderr,"decision mismatch\n");exit(3);}JS_FreeCString(ctx,xs);JS_FreeCString(ctx,ys);JS_FreeValue(ctx,x);JS_FreeValue(ctx,y);
}
int main(int argc,char **argv){
    if(argc!=4){fprintf(stderr,"usage: native-budget controller.js fixtures.jsonl script|module\n");return 1;}
    size_t source_n;char *source=readfile(argv[1],&source_n);FILE *input=fopen(argv[2],"r");if(!input){perror(argv[2]);return 1;}
    int module=!strcmp(argv[3],"module");if(!module&&strcmp(argv[3],"script"))return 1;
    Budget b={0,4000};JSRuntime *rt=NULL;JSContext *ctx=NULL;JSValue ctl=JS_UNDEFINED;
    char *line=NULL;size_t cap=0;ssize_t n;unsigned games=0,ticks=0;
    puts("kind,checks,cpu_ms,sampled_malloc_bytes");
    while((n=getline(&line,&cap,input))>=0){
        /* Draft begins a fresh game/runtime. Exact kind prefix is emitted by the fixture generator. */
        if(!strncmp(line,"{\"kind\":\"draft\"",15)){
            if(ctx){JS_FreeValue(ctx,ctl);JS_FreeContext(ctx);JS_FreeRuntime(rt);}rt=JS_NewRuntime();if(!rt)return 1;
            JS_SetMemoryLimit(rt,16*1024*1024);JS_SetMaxStackSize(rt,512*1024);ctx=JS_NewContext(rt);if(!ctx)return 1;JS_SetInterruptHandler(rt,interrupt,&b);
            b.count=0;b.limit=4000;double t=cpu_ms();JSValue init=JS_Eval(ctx,source,source_n,"controller.js",module?JS_EVAL_TYPE_MODULE:JS_EVAL_TYPE_GLOBAL);double dt=cpu_ms()-t;if(JS_IsException(init))fail(ctx,"load");JS_FreeValue(ctx,init);
            JSMemoryUsage mem;JS_ComputeMemoryUsage(rt,&mem);printf("load,%u,%.6f,%lld\n",b.count,dt,(long long)mem.malloc_size);
            JSValue global=JS_GetGlobalObject(ctx);ctl=property(ctx,global,"controller");JS_FreeValue(ctx,global);if(!JS_IsObject(ctl)){fprintf(stderr,"missing controller\n");return 2;}games++;
        }
        if(!ctx){fprintf(stderr,"missing draft fixture\n");return 2;}
        b.count=0;b.limit=4000;JSValue row=JS_ParseJSON(ctx,line,(size_t)n,"fixture.json");if(JS_IsException(row))fail(ctx,"fixture JSON");
        JSValue kind=property(ctx,row,"kind"),obs=property(ctx,row,"input");const char *k=JS_ToCString(ctx,kind);if(!k)return 2;
        int tick=!strcmp(k,"tick"),hello=!strcmp(k,"hello");if(!tick&&!hello&&strcmp(k,"draft"))return 2;
        JSValue fun=property(ctx,ctl,k);b.count=0;b.limit=tick?40:4000;double t=cpu_ms();JSValue result=JS_Call(ctx,fun,ctl,1,&obs);double dt=cpu_ms()-t;unsigned checks=b.count;
        if(JS_IsException(result))fail(ctx,k);
        /* Validation itself is outside the controller's interruption budget. */
        b.count=0;b.limit=4000;if(!hello){JSValue expected=property(ctx,row,"expected");equal_json(ctx,result,expected);JS_FreeValue(ctx,expected);}
        if(tick)ticks++;
        JSMemoryUsage mem;long long bytes=-1;if(!tick||ticks%60==0){JS_ComputeMemoryUsage(rt,&mem);bytes=(long long)mem.malloc_size;}
        printf("%s,%u,%.6f,%lld\n",k,checks,dt,bytes);
        JS_FreeValue(ctx,result);JS_FreeValue(ctx,fun);JS_FreeValue(ctx,obs);JS_FreeCString(ctx,k);JS_FreeValue(ctx,kind);JS_FreeValue(ctx,row);
    }
    fprintf(stderr,"verified %u games, %u ticks, mode=%s\n",games,ticks,argv[3]);
    if(ctx){JS_FreeValue(ctx,ctl);JS_FreeContext(ctx);JS_FreeRuntime(rt);}free(line);free(source);fclose(input);return games&&ticks?0:2;
}
