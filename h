[1mdiff --git a/k8s/deployment.yaml b/k8s/deployment.yaml[m
[1mindex 3a79857..cfd4641 100644[m
[1m--- a/k8s/deployment.yaml[m
[1m+++ b/k8s/deployment.yaml[m
[36m@@ -14,7 +14,7 @@[m [mspec:[m
     spec:[m
       containers:[m
         - name: cloudvote[m
[31m-          image: ghcr.io/rahulrangani76/cloudvote:v2[m
[32m+[m[32m          image: ghcr.io/rahulrangani76/cloudvote:v5[m
           ports:[m
             - containerPort: 3000[m
           env:[m
